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
        });
    }

    /**
     * Return the current wallet balance as a decimal string.
     */
    public function getBalance(string $accountId): string
    {
        $wallet = $this->getOrCreateWallet($accountId);

        return (string) $wallet->balance;
    }

    /**
     * Runner may access new tasks only when balance is greater than zero.
     */
    public function hasPositiveBalance(string $accountId): bool
    {
        return $this->decimalToMinorUnits(
            $this->getBalance($accountId)
        ) > 0;
    }

    /**
     * Deduct the locked Platform Fee when a Custom Delivery is completed.
     *
     * The balance is allowed to become negative.
     * The deduction is protected against duplicate execution.
     */
    public function debitPlatformFee(
        string $customDeliveryId
    ): ?CreditTransaction {
        return DB::transaction(function () use ($customDeliveryId) {
            $delivery = CustomDelivery::query()
                ->where('custom_delivery_id', $customDeliveryId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($delivery->fee_debit_status === 'DEBITED') {
                return CreditTransaction::query()
                    ->where(
                        'idempotency_key',
                        'platform-fee:' . $customDeliveryId
                    )
                    ->first();
            }

            $runnerAccountId = $delivery->assigned_runner_account_id;

            if (!$runnerAccountId) {
                throw new RuntimeException(
                    'Custom Delivery has no assigned Runner.'
                );
            }

            $feeAmount = (string) $delivery->platform_fee_amount;
            $feeMinorUnits = $this->decimalToMinorUnits($feeAmount);

            if ($feeMinorUnits < 0) {
                throw new RuntimeException(
                    'Platform Fee cannot be negative.'
                );
            }

            $idempotencyKey = 'platform-fee:' . $customDeliveryId;

            $existingTransaction = CreditTransaction::query()
                ->where('idempotency_key', $idempotencyKey)
                ->first();

            if ($existingTransaction) {
                $delivery->update([
                    'fee_debit_status' => 'DEBITED',
                ]);

                return $existingTransaction;
            }

            $wallet = $this->getOrCreateWallet($runnerAccountId);

            $wallet = CreditWallet::query()
                ->where('wallet_id', $wallet->wallet_id)
                ->lockForUpdate()
                ->firstOrFail();

            if (!$wallet->isActive()) {
                throw new RuntimeException(
                    'Runner Credit wallet is not active.'
                );
            }

            $balanceBefore = $this->decimalToMinorUnits(
                (string) $wallet->balance
            );

            $balanceAfter = $balanceBefore - $feeMinorUnits;

            // Zero-fee delivery: mark as processed without a debit.
            if ($feeMinorUnits === 0) {
                $delivery->update([
                    'fee_debit_status' => 'DEBITED',
                ]);

                return null;
            }

            $wallet->update([
                'balance' => $this->minorUnitsToDecimal($balanceAfter),
            ]);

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

            $delivery->update([
                'fee_debit_status' => 'DEBITED',
            ]);

            return $transaction;
        }, 3);
    }

    /**
     * Convert a decimal amount into integer sen.
     *
     * This avoids floating-point calculations.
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
