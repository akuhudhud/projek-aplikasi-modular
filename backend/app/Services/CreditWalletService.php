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
     * Runner hanya boleh menerima kerja baharu jika:
     * - Wallet aktif.
     * - Baki Credit positif.
     * - Tiada Platform Fee tertunggak.
     */
    public function hasPositiveBalance(string $accountId): bool
    {
        $wallet = $this->getOrCreateWallet($accountId);

        return $wallet->isActive()
            && $this->decimalToMinorUnits(
                (string) $wallet->balance
            ) > 0
            && !$this->hasOutstandingPlatformFees($accountId);
    }

    /**
     * Semak sama ada Runner mempunyai Platform Fee tertunggak.
     */
    public function hasOutstandingPlatformFees(string $accountId): bool
    {
        return CustomDelivery::query()
            ->where('assigned_runner_account_id', $accountId)
            ->where('status', CustomDelivery::STATUS_COMPLETED)
            ->where(
                'fee_debit_status',
                CustomDelivery::FEE_DEBIT_PENDING
            )
            ->exists();
    }

    /**
     * Deduct Platform Fee after Custom Delivery is completed.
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

            $idempotencyKey = 'platform-fee:' . $customDeliveryId;

            $existingTransaction = CreditTransaction::query()
                ->where('idempotency_key', $idempotencyKey)
                ->first();

            if ($delivery->fee_debit_status === CustomDelivery::FEE_DEBITED) {
                if ($feeMinorUnits === 0) {
                    if ($existingTransaction) {
                        throw new RuntimeException(
                            'Credit ledger integrity error: unexpected debit transaction for zero fee.'
                        );
                    }

                    return null;
                }

                if (!$existingTransaction) {
                    throw new RuntimeException(
                        'Credit ledger integrity error: debit transaction is missing.'
                    );
                }

                $this->assertPlatformFeeTransactionMatches(
                    $existingTransaction,
                    $delivery,
                    $runnerAccountId,
                    $feeMinorUnits
                );

                return $existingTransaction;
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

            if ($existingTransaction) {
                $this->assertPlatformFeeTransactionMatches(
                    $existingTransaction,
                    $delivery,
                    $runnerAccountId,
                    $feeMinorUnits
                );

                $delivery->fee_debit_status = CustomDelivery::FEE_DEBITED;
                $delivery->fee_debited_at =
                    $existingTransaction->created_at ?? now();
                $delivery->save();

                return $existingTransaction;
            }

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
                $transaction = null;
            }

            $delivery->fee_debit_status = CustomDelivery::FEE_DEBITED;
            $delivery->fee_debited_at = now();
            $delivery->save();

            return $transaction;
        }, 3);
    }

    private function assertPlatformFeeTransactionMatches(
        CreditTransaction $transaction,
        CustomDelivery $delivery,
        string $runnerAccountId,
        int $expectedFeeMinorUnits
    ): void {
        if ($expectedFeeMinorUnits <= 0) {
            throw new RuntimeException(
                'Credit ledger integrity error: unexpected transaction amount.'
            );
        }

        $wallet = CreditWallet::query()
            ->where('wallet_id', $transaction->wallet_id)
            ->first();

        if (
            !$wallet
            || $wallet->account_id !== $runnerAccountId
            || $transaction->account_id !== $runnerAccountId
            || $transaction->type !== CreditTransaction::TYPE_PLATFORM_FEE_DEBIT
            || $transaction->direction !== CreditTransaction::DIRECTION_DEBIT
            || $transaction->reference_type !== 'CUSTOM_DELIVERY'
            || $transaction->reference_id !== $delivery->custom_delivery_id
            || $transaction->idempotency_key !==
                'platform-fee:' . $delivery->custom_delivery_id
            || $transaction->currency !== $wallet->currency
        ) {
            throw new RuntimeException(
                'Credit ledger integrity error: transaction details mismatch.'
            );
        }

        $amount = $this->decimalToMinorUnits(
            (string) $transaction->amount
        );

        $balanceBefore = $this->decimalToMinorUnits(
            (string) $transaction->balance_before
        );

        $balanceAfter = $this->decimalToMinorUnits(
            (string) $transaction->balance_after
        );

        if (
            $amount !== $expectedFeeMinorUnits
            || $balanceAfter !== ($balanceBefore - $amount)
        ) {
            throw new RuntimeException(
                'Credit ledger integrity error: transaction amount or balance mismatch.'
            );
        }
    }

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
            ? (int) str_pad($parts[1], 2, '0', STR_PAD_RIGHT)
            : 0;

        $minorUnits = ($ringgit * 100) + $sen;

        return $negative ? -$minorUnits : $minorUnits;
    }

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
