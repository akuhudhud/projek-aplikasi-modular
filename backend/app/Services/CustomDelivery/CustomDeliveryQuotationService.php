<?php

namespace App\Services\CustomDelivery;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Services\CreditWalletService;
use App\Services\PlatformFeeService;
use Carbon\Carbon;
use DomainException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CustomDeliveryQuotationService
{
    public function __construct(
        private readonly CreditWalletService $creditWalletService,
        private readonly PlatformFeeService $platformFeeService
    ) {
    }

    /**
     * Runner menghantar quotation.
     */
    public function submit(
        Account $runner,
        string $customDeliveryId,
        string $amount,
        ?string $message = null
    ): CustomDeliveryQuotation {
        $amount = trim($amount);

        if (!preg_match('/^\d{1,10}(?:\.\d{1,2})?$/', $amount)) {
            throw new DomainException('Quotation amount is invalid.');
        }

        try {
            $breakdown = $this->platformFeeService
                ->calculateBreakdown($amount);
        } catch (\InvalidArgumentException $exception) {
            throw new DomainException(
                $exception->getMessage(),
                previous: $exception
            );
        }

        if ($message !== null) {
            $message = trim($message);

            if (mb_strlen($message) > 2000) {
                throw new DomainException(
                    'Quotation message is too long.'
                );
            }

            if ($message === '') {
                $message = null;
            }
        }

        $result = DB::transaction(function () use (
            $runner,
            $customDeliveryId,
            $breakdown,
            $message
        ): array {
            $item = CustomDelivery::query()
                ->whereKey($customDeliveryId)
                ->lockForUpdate()
                ->first();

            if (!$item) {
                throw (new ModelNotFoundException())
                    ->setModel(CustomDelivery::class, [$customDeliveryId]);
            }

            if ($this->expireIfDue($item)) {
                return ['expired' => true];
            }

            if ($item->status !== CustomDelivery::STATUS_OPEN) {
                throw new DomainException(
                    'This Custom Delivery is no longer accepting quotations.'
                );
            }

            $lockedRunner = Account::query()
                ->whereKey($runner->id)
                ->lockForUpdate()
                ->first();

            if (
                !$lockedRunner
                || !$this->isEligibleRunner($lockedRunner)
            ) {
                throw new DomainException(
                    'Only active and approved Runners may submit quotations.'
                );
            }

            if ($lockedRunner->id === $item->customer_account_id) {
                throw new DomainException(
                    'A customer cannot submit a quotation on their own request.'
                );
            }

            if (
                $item->target_runner_account_id !== null
                && $item->target_runner_account_id !== $lockedRunner->id
            ) {
                throw new DomainException(
                    'This Custom Delivery is assigned to another target Runner.'
                );
            }

            if (!$this->creditWalletService->hasPositiveBalance(
                $lockedRunner->id
            )) {
                throw new DomainException(
                    'Positive Credit balance is required to submit a quotation.'
                );
            }

            $existing = CustomDeliveryQuotation::query()
                ->where('custom_delivery_id', $item->custom_delivery_id)
                ->where('runner_account_id', $lockedRunner->id)
                ->where(
                    'status',
                    CustomDeliveryQuotation::STATUS_SUBMITTED
                )
                ->exists();

            if ($existing) {
                throw new DomainException(
                    'You already have a submitted quotation for this request.'
                );
            }

            $quotation = CustomDeliveryQuotation::query()->create([
                'quotation_id' => (string) Str::uuid(),
                'custom_delivery_id' => $item->custom_delivery_id,
                'runner_account_id' => $lockedRunner->id,
                'amount' => $breakdown['quotation_amount'],
                'currency' => 'MYR',
                'message' => $message,
                'status' => CustomDeliveryQuotation::STATUS_SUBMITTED,
            ]);

            return [
                'expired' => false,
                'quotation' => $quotation,
            ];
        }, 3);

        if ($result['expired']) {
            throw new DomainException(
                'This Custom Delivery has expired.'
            );
        }

        return $result['quotation'];
    }

    /**
     * Runner menarik balik quotation.
     */
    public function withdraw(
        Account $runner,
        string $customDeliveryId,
        string $quotationId
    ): CustomDeliveryQuotation {
        $result = DB::transaction(function () use (
            $runner,
            $customDeliveryId,
            $quotationId
        ): array {
            $item = CustomDelivery::query()
                ->whereKey($customDeliveryId)
                ->lockForUpdate()
                ->first();

            if (!$item) {
                throw (new ModelNotFoundException())
                    ->setModel(CustomDelivery::class, [$customDeliveryId]);
            }

            if ($this->expireIfDue($item)) {
                return ['expired' => true];
            }

            if ($item->status !== CustomDelivery::STATUS_OPEN) {
                throw new DomainException(
                    'A quotation can only be withdrawn while the request is open.'
                );
            }

            $quotation = CustomDeliveryQuotation::query()
                ->whereKey($quotationId)
                ->where(
                    'custom_delivery_id',
                    $item->custom_delivery_id
                )
                ->lockForUpdate()
                ->first();

            if (!$quotation) {
                throw (new ModelNotFoundException())
                    ->setModel(CustomDeliveryQuotation::class, [$quotationId]);
            }

            if ($quotation->runner_account_id !== $runner->id) {
                throw new DomainException(
                    'Only the quotation owner may withdraw it.'
                );
            }

            if (
                $quotation->status
                !== CustomDeliveryQuotation::STATUS_SUBMITTED
            ) {
                throw new DomainException(
                    'Only submitted quotations may be withdrawn.'
                );
            }

            $quotation->forceFill([
                'status' => CustomDeliveryQuotation::STATUS_WITHDRAWN,
                'withdrawn_at' => now(),
            ])->save();

            return [
                'expired' => false,
                'quotation' => $quotation->refresh(),
            ];
        }, 3);

        if ($result['expired']) {
            throw new DomainException(
                'This Custom Delivery has expired.'
            );
        }

        return $result['quotation'];
    }

    /**
     * Paparkan pecahan harga kepada Customer sebelum Award.
     */
    public function preview(
        string $customDeliveryId,
        string $quotationId
    ): array {
        $item = CustomDelivery::query()
            ->whereKey($customDeliveryId)
            ->first();

        if (!$item) {
            throw (new ModelNotFoundException())
                ->setModel(CustomDelivery::class, [$customDeliveryId]);
        }

        $quotation = CustomDeliveryQuotation::query()
            ->whereKey($quotationId)
            ->where('custom_delivery_id', $item->custom_delivery_id)
            ->first();

        if (!$quotation) {
            throw (new ModelNotFoundException())
                ->setModel(CustomDeliveryQuotation::class, [$quotationId]);
        }

        if (
            $quotation->status
            !== CustomDeliveryQuotation::STATUS_SUBMITTED
        ) {
            throw new DomainException(
                'This quotation is not available for Award.'
            );
        }

        $breakdown = $this->platformFeeService->calculateBreakdown(
            (string) $quotation->amount
        );

        return [
            'custom_delivery_id' => $item->custom_delivery_id,
            'quotation_id' => $quotation->quotation_id,
            'quotation_amount' => $breakdown['quotation_amount'],
            'platform_fee_rate' => $breakdown['fee_rate'],
            'platform_fee' => $breakdown['platform_fee'],
            'customer_total' => $breakdown['customer_total'],
            'currency' => 'MYR',
        ];
    }

    /**
     * Luputkan request dan quotation yang masih dihantar.
     * Dipanggil ketika rekod Custom Delivery dikunci.
     */
    private function expireIfDue(CustomDelivery $item): bool
    {
        $expiresAt = $item->getRawOriginal('expires_at');

        if (
            $item->status !== CustomDelivery::STATUS_OPEN
            || $expiresAt === null
            || Carbon::parse((string) $expiresAt)->isFuture()
        ) {
            return false;
        }

        $now = now();

        $item->forceFill([
            'status' => CustomDelivery::STATUS_EXPIRED,
        ])->save();

        CustomDeliveryQuotation::query()
            ->where('custom_delivery_id', $item->custom_delivery_id)
            ->where(
                'status',
                CustomDeliveryQuotation::STATUS_SUBMITTED
            )
            ->update([
                'status' => CustomDeliveryQuotation::STATUS_EXPIRED,
                'updated_at' => $now,
            ]);

        return true;
    }

    private function isEligibleRunner(Account $account): bool
    {
        return $account->status === 'ACTIVE'
            && $account->runner_status
                === Account::RUNNER_STATUS_APPROVED;
    }
}
