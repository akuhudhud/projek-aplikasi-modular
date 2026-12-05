<?php

namespace App\Services;

use App\Models\Account;
use App\Models\CreditTopUpRequest;
use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class CreditTopUpService
{
    private const MAX_MINOR_UNITS = 999999999999;

    public function __construct(
        private readonly CreditWalletService $walletService
    ) {
    }

    public function createRequest(
        string $accountId,
        string $amount,
        string $proofPath,
        ?string $paymentReference = null
    ): CreditTopUpRequest {
        $amountInSen = $this->decimalToMinorUnits($amount);

        if ($amountInSen <= 0) {
            throw new RuntimeException(
                'Top Up amount must be greater than zero.'
            );
        }

        if (trim($proofPath) === '') {
            throw new RuntimeException(
                'Payment proof is required.'
            );
        }

        return DB::transaction(function () use (
            $accountId,
            $amountInSen,
            $proofPath,
            $paymentReference
        ) {
            $wallet = $this->walletService->getOrCreateWallet(
                $accountId
            );

            $wallet = CreditWallet::query()
                ->where('wallet_id', $wallet->wallet_id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($wallet->account_id !== $accountId) {
                throw new RuntimeException(
                    'Credit wallet ownership mismatch.'
                );
            }

            if (!$wallet->isActive()) {
                throw new RuntimeException(
                    'Credit wallet is not active.'
                );
            }

            return CreditTopUpRequest::query()->create([
                'top_up_id' => (string) Str::uuid(),
                'account_id' => $accountId,
                'wallet_id' => $wallet->wallet_id,
                'reference_code' => $this->generateReferenceCode(),
                'amount' => $this->minorUnitsToDecimal($amountInSen),
                'currency' => $wallet->currency,
                'payment_method' => CreditTopUpRequest::PAYMENT_METHOD_MANUAL_TRANSFER,
                'payment_reference' => $paymentReference,
                'proof_path' => $proofPath,
                'status' => CreditTopUpRequest::STATUS_PENDING,
            ]);
        }, 3);
    }

    public function approve(
        string $topUpId,
        Account $reviewer
    ): CreditTopUpRequest {
        return DB::transaction(function () use (
            $topUpId,
            $reviewer
        ) {
            $topUp = CreditTopUpRequest::query()
                ->where('top_up_id', $topUpId)
                ->lockForUpdate()
                ->firstOrFail();

            if (!$topUp->isPending()) {
                throw new RuntimeException(
                    'This Top Up request has already been reviewed.'
                );
            }

            $wallet = CreditWallet::query()
                ->where('wallet_id', $topUp->wallet_id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($wallet->account_id !== $topUp->account_id) {
                throw new RuntimeException(
                    'Top Up wallet ownership mismatch.'
                );
            }

            if ($wallet->currency !== $topUp->currency) {
                throw new RuntimeException(
                    'Top Up wallet currency mismatch.'
                );
            }

            if (!$wallet->isActive()) {
                throw new RuntimeException(
                    'Credit wallet is not active.'
                );
            }

            $idempotencyKey = 'top-up:' . $topUp->top_up_id;

            $existingTransaction = CreditTransaction::query()
                ->where('idempotency_key', $idempotencyKey)
                ->first();

            if ($existingTransaction) {
                throw new RuntimeException(
                    'This Top Up has already been credited.'
                );
            }

            $amountInSen = $this->decimalToMinorUnits(
                (string) $topUp->amount
            );

            if ($amountInSen <= 0) {
                throw new RuntimeException(
                    'Invalid Top Up amount.'
                );
            }

            $balanceBefore = $this->decimalToMinorUnits(
                (string) $wallet->balance
            );

            if (
                $amountInSen
                > self::MAX_MINOR_UNITS - $balanceBefore
            ) {
                throw new RuntimeException(
                    'Top Up would exceed the maximum Credit balance.'
                );
            }

            $balanceAfter = $balanceBefore + $amountInSen;

            $wallet->update([
                'balance' => $this->minorUnitsToDecimal(
                    $balanceAfter
                ),
            ]);

            $transaction = CreditTransaction::query()->create([
                'transaction_id' => (string) Str::uuid(),
                'wallet_id' => $wallet->wallet_id,
                'account_id' => $topUp->account_id,
                'type' => CreditTransaction::TYPE_TOP_UP,
                'direction' => CreditTransaction::DIRECTION_CREDIT,
                'amount' => $this->minorUnitsToDecimal(
                    $amountInSen
                ),
                'balance_before' => $this->minorUnitsToDecimal(
                    $balanceBefore
                ),
                'balance_after' => $this->minorUnitsToDecimal(
                    $balanceAfter
                ),
                'currency' => $wallet->currency,
                'reference_type' => 'CREDIT_TOP_UP',
                'reference_id' => $topUp->top_up_id,
                'idempotency_key' => $idempotencyKey,
                'description' => 'Manual Credit Top Up approved by Admin',
                'created_by_account_id' => $reviewer->id,
            ]);

            $topUp->update([
                'status' => CreditTopUpRequest::STATUS_APPROVED,
                'reviewed_by_account_id' => $reviewer->id,
                'reviewed_at' => now(),
                'credit_transaction_id' => $transaction->transaction_id,
                'rejection_reason' => null,
            ]);

            return $topUp->fresh([
                'account',
                'wallet',
                'reviewer',
                'creditTransaction',
            ]);
        }, 3);
    }

    public function reject(
        string $topUpId,
        Account $reviewer,
        string $reason
    ): CreditTopUpRequest {
        $reason = trim($reason);

        if ($reason === '') {
            throw new RuntimeException(
                'A rejection reason is required.'
            );
        }

        return DB::transaction(function () use (
            $topUpId,
            $reviewer,
            $reason
        ) {
            $topUp = CreditTopUpRequest::query()
                ->where('top_up_id', $topUpId)
                ->lockForUpdate()
                ->firstOrFail();

            if (!$topUp->isPending()) {
                throw new RuntimeException(
                    'This Top Up request has already been reviewed.'
                );
            }

            $topUp->update([
                'status' => CreditTopUpRequest::STATUS_REJECTED,
                'rejection_reason' => $reason,
                'reviewed_by_account_id' => $reviewer->id,
                'reviewed_at' => now(),
            ]);

            return $topUp->fresh([
                'account',
                'wallet',
                'reviewer',
            ]);
        }, 3);
    }

    private function generateReferenceCode(): string
    {
        do {
            $reference = 'CTU-' . strtoupper(Str::random(12));

            $exists = CreditTopUpRequest::query()
                ->where('reference_code', $reference)
                ->exists();
        } while ($exists);

        return $reference;
    }

    private function decimalToMinorUnits(string $amount): int
    {
        $amount = trim($amount);

        if (!preg_match('/^\d+(?:\.\d{1,2})?$/', $amount)) {
            throw new RuntimeException(
                'Invalid monetary amount.'
            );
        }

        $parts = explode('.', $amount, 2);
        $ringgitText = ltrim($parts[0], '0');
        $ringgitText = $ringgitText === '' ? '0' : $ringgitText;

        if (strlen($ringgitText) > 10) {
            throw new RuntimeException(
                'Monetary amount exceeds the supported limit.'
            );
        }

        $ringgit = (int) $ringgitText;

        $sen = isset($parts[1])
            ? (int) str_pad($parts[1], 2, '0')
            : 0;

        $minorUnits = ($ringgit * 100) + $sen;

        if ($minorUnits > self::MAX_MINOR_UNITS) {
            throw new RuntimeException(
                'Monetary amount exceeds the supported limit.'
            );
        }

        return $minorUnits;
    }

    private function minorUnitsToDecimal(int $minorUnits): string
    {
        $ringgit = intdiv($minorUnits, 100);
        $sen = $minorUnits % 100;

        return $ringgit
            . '.'
            . str_pad((string) $sen, 2, '0', STR_PAD_LEFT);
    }
}
