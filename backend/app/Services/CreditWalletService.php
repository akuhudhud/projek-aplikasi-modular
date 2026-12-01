<?php

namespace App\Services;

use App\Models\Account;
use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use App\Models\CustomDelivery;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class CreditWalletService
{
    /**
     * Get an account wallet, creating one when necessary.
     */
    public function getOrCreateWallet(string $accountId): CreditWallet
    {
        return DB::transaction(function () use ($accountId) {
            Account::query()
                ->whereKey($accountId)
                ->lockForUpdate()
                ->firstOrFail();

            return CreditWallet::query()->firstOrCreate(
                ['account_id' => $accountId],
                [
                    'wallet_id' => (string) Str::uuid(),
                    'balance' => '0.00',
                    'currency' => 'MYR',
                    'status' => CreditWallet::STATUS_ACTIVE,
                ]
            );
        }, 3);
    }

    public function getBalance(string $accountId): string
    {
        return (string) $this->getOrCreateWallet($accountId)->balance;
    }

    /**
     * Only positive Credit balance permits new task access.
     */
    public function hasPositiveBalance(string $accountId): bool
    {
        return $this->decimalToMinorUnits(
            $this->getBalance($accountId)
        ) > 0;
    }

    /**
     * Deduct Platform Fee after Custom Delivery is completed.
     *
     * Negative wallet balances are permitted.
     * The deduction is idempotent per Custom Delivery.
     */
    public function debitPlatformFee(
        string $customDeliveryId
    ): ?CreditTransaction {
        return DB::transaction(function () use ($customDeliveryId) {
            $delivery = CustomDelivery::query()
                ->where('custom_delivery_id', $customDeliveryId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($delivery->status !== CustomDelivery::STATUS_COMPLETED) {
                throw new RuntimeException(
                    'Platform Fee can only be deducted after task completion.'
                );
            }

            $idempotencyKey = 'platform-fee:' . $customDeliveryId;

            if ($delivery->fee_debit_status === CustomDelivery::FEE_DEBITED) {
                $existing = CreditTransaction::query()
                    ->where('idempotency_key', $idempotencyKey)
                    ->first();

                if ((int) $this->decimalToMinorUnits(
                    (string) $delivery->platform_fee_amount
                ) > 0 && !$existing) {
                    throw new RuntimeException(
                        'Credit ledger integrity error: debit transaction is missing.'
                    );
                }

                return $existing;
            }

            if (!in_array(
                $delivery->fee_debit_status,
                [
                    CustomDelivery::FEE_DEBIT_NOT_DUE,
                    CustomDelivery::FEE_DEBIT_PENDING,
                ],
                true
            )) {
                throw new RuntimeException(
                    'Invalid Platform Fee debit status.'
                );
            }

            $runnerAccountId = $delivery->assigned_runner_account_id;

            if (!$runnerAccountId) {
                throw new RuntimeException(
                    'Custom Delivery has no assigned Runner.'
                );
            }

            if ($delivery->platform_fee_amount === null) {
                throw new RuntimeException(
                    'Platform Fee snapshot is missing.'
                );
            }

            $feeMinorUnits = $this->decimalToMinorUnits(
                (string) $delivery->platform_fee_amount
            );

            if ($feeMinorUnits < 0) {
                throw new RuntimeException(
                    'Platform Fee cannot be negative.'
                );
            }

            $existingTransaction = CreditTransaction::query()
                ->where('idempotency_key', $idempotencyKey)
                ->first();

            if ($existingTransaction) {
                if (
                    $existingTransaction->account_id !== $runnerAccountId
                    || $existingTransaction->reference_id !== $customDeliveryId
                ) {
                    throw new RuntimeException(
                        'Credit ledger integrity error: transaction reference mismatch.'
                    );
                }

                $delivery->fee_debit_status = CustomDelivery::FEE_DEBITED;
                $delivery->fee_debited_at = $existingTransaction->created_at ?? now();
                $delivery->save();

                return $existingTransaction;
            }

            // Lock account first, then wallet.
            Account::query()
                ->whereKey($runnerAccountId)
                ->lockForUpdate()
                ->firstOrFail();

            $wallet = CreditWallet::query()
                ->where('account_id', $runnerAccountId)
                ->lockForUpdate()
                ->first();

            if (!$wallet) {
                $wallet = CreditWallet::query()->create([
                    'wallet_id' => (string) Str::uuid(),
                    'account_id' => $runnerAccountId,
                    'balance' => '0.00',
                    'currency' => 'MYR',
                    'status' => CreditWallet::STATUS_ACTIVE,
                ]);

                // Lock the newly created wallet row.
                $wallet = CreditWallet::query()
                    ->where('wallet_id', $wallet->wallet_id)
                    ->lockForUpdate()
                    ->firstOrFail();
            }

            if (!$wallet->isActive()) {
                throw new RuntimeException(
                    'Runner Credit wallet is not active.'
                );
            }

            $balanceBefore = $this->decimalToMinorUnits(
                (string) $wallet->balance
            );

            $balanceAfter = $balanceBefore - $feeMinorUnits;

            if ($feeMinorUnits > 0) {
                $wallet->balance = $this->minorUnitsToDecimal(
                    $balanceAfter
                );
                $wallet->save();

                $transaction = CreditTransaction::query()->create([
                    'transaction_id' => (string) Str::uuid(),
                    'wallet_id' => $wallet->wallet_id,
                    'account_id' => $runnerAccountId,
                    'type' => CreditTransaction::TYPE_PLATFORM_FEE_DEBIT,
                    'direction' => CreditTransaction::DIRECTION_DEBIT,
                    'amount' => $this->minorUnitsToDecimal($feeMinorUnits),
                    'balance_before' => $this->minorUnitsToDecimal(
                        $balanceBefore
                    ),
                    'balance_after' => $this->minorUnitsToDecimal(
                        $balanceAfter
                    ),
                    'currency' => $wallet->currency,
                    'reference_type' => 'CUSTOM_DELIVERY',
                    'reference_id' => $customDeliveryId,
                    'idempotency_key' => $idempotencyKey,
                    'description' => 'Platform Fee deduction for Custom Delivery',
                ]);
            } else {
                // Zero fee: no financial transaction is necessary.
                $transaction = null;
            }

            $delivery->fee_debit_status = CustomDelivery::FEE_DEBITED;
            $delivery->fee_debited_at = now();
            $delivery->save();

            return $transaction;
        }, 3);
    }

    /**
     * Convert a decimal amount into integer sen.
     */
    private function decimalToMinorUnits(string $amount): int
    {
        $amount = trim($amount);

        if (!preg_match('/^-?\d+(?:\.\d{1,2})?$/', $amount)) {
            throw new RuntimeException(
                'Invalid monetary amount: ' . $amount
            );
        }

        $negative = str_starts_with($amount, '-');

        if ($negative) {
            $amount = substr($amount, 1);
        }

        $parts = explode('.', $amount, 2);

        $ringgit = (int) $parts[0];

        $sen = isset($parts[1])
            ? (int) str_pad($parts[1], 2, '0')
            : 0;

        $minorUnits = ($ringgit * 100) + $sen;

        return $negative ? -$minorUnits : $minorUnits;
    }

    /**
     * Convert integer sen into a two-decimal monetary string.
     */
    private function minorUnitsToDecimal(int $minorUnits): string
    {
        $negative = $minorUnits < 0;
        $absolute = abs($minorUnits);

        $ringgit = intdiv($absolute, 100);
        $sen = $absolute % 100;

        return ($negative ? '-' : '')
            . $ringgit
            . '.'
            . str_pad((string) $sen, 2, '0', STR_PAD_LEFT);
    }
}
