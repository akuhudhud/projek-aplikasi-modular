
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

class CustomDeliveryAwardService
{
    public function __construct(
        private readonly CreditWalletService $creditWalletService,
        private readonly PlatformFeeService $platformFeeService
    ) {
    }

    /**
     * Customer menerima satu quotation.
     *
     * Tiada rekod Core Task baharu diwujudkan.
     * Custom Delivery yang sama diteruskan sehingga selesai.
     */
    public function award(
        Account $customer,
        string $customDeliveryId,
        string $quotationId,
        string $confirmedFeeRate
    ): CustomDelivery {
        $result = DB::transaction(function () use (
            $customer,
            $customDeliveryId,
            $quotationId,
            $confirmedFeeRate
        ): array {
            $lockedCustomer = Account::query()
                ->whereKey($customer->id)
                ->lockForUpdate()
                ->first();

            if (
                !$lockedCustomer
                || $lockedCustomer->status !== 'ACTIVE'
                || $lockedCustomer->role !== 'USER'
            ) {
                throw new DomainException(
                    'Only active Customer accounts may Award a quotation.'
                );
            }

            $item = CustomDelivery::query()
                ->whereKey($customDeliveryId)
                ->lockForUpdate()
                ->first();

            if (!$item) {
                throw (new ModelNotFoundException())
                    ->setModel(CustomDelivery::class, [
                        $customDeliveryId,
                    ]);
            }

            if ($item->customer_account_id !== $lockedCustomer->id) {
                throw new DomainException(
                    'Only the customer who created this request may Award a quotation.'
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
                    ->setModel(CustomDeliveryQuotation::class, [
                        $quotationId,
                    ]);
            }

            /*
             * Idempotent retry.
             * Award yang sama tidak menghasilkan tugasan baharu.
             */
            if ($item->winning_quotation_id !== null) {
                if (
                    $item->winning_quotation_id
                    !== $quotation->quotation_id
                ) {
                    throw new DomainException(
                        'Another quotation has already been awarded.'
                    );
                }

                return [
                    'expired' => false,
                    'delivery' => $item->refresh(),
                ];
            }

            /*
             * Luputkan request dan quotation dalam transaksi.
             * Exception dilempar selepas transaksi commit.
             */
            if ($this->expireIfDue($item)) {
                return [
                    'expired' => true,
                    'delivery' => null,
                ];
            }

            if ($item->status !== CustomDelivery::STATUS_OPEN) {
                throw new DomainException(
                    'This Custom Delivery cannot be awarded in its current state.'
                );
            }

            if (
                $quotation->status
                !== CustomDeliveryQuotation::STATUS_SUBMITTED
            ) {
                throw new DomainException(
                    'The selected quotation is no longer available.'
                );
            }

            $runner = Account::query()
                ->whereKey($quotation->runner_account_id)
                ->lockForUpdate()
                ->first();

            if (
                !$runner
                || !$this->isEligibleRunner($runner)
            ) {
                throw new DomainException(
                    'The selected Runner is no longer active and approved.'
                );
            }

            if (
                $item->target_runner_account_id !== null
                && $item->target_runner_account_id !== $runner->id
            ) {
                throw new DomainException(
                    'The selected quotation does not belong to the target Runner.'
                );
            }

            if (!$this->creditWalletService->hasPositiveBalance(
                $runner->id
            )) {
                throw new DomainException(
                    'The selected Runner must have positive Credit to receive a new task.'
                );
            }

            $setting = $this->platformFeeService->getCurrentSetting();

            $currentRate = (string) $setting->fee_rate;

            try {
                $confirmedBreakdown = $this->platformFeeService
                    ->calculateBreakdown(
                        (string) $quotation->amount,
                        $confirmedFeeRate
                    );

                $currentBreakdown = $this->platformFeeService
                    ->calculateBreakdown(
                        (string) $quotation->amount,
                        $currentRate
                    );
            } catch (\InvalidArgumentException $exception) {
                throw new DomainException(
                    'The confirmed Platform Fee rate is invalid.',
                    previous: $exception
                );
            }

            if (
                $confirmedBreakdown['fee_rate']
                !== $currentBreakdown['fee_rate']
            ) {
                throw new DomainException(
                    'Platform Fee has changed. New total: RM'
                    . $currentBreakdown['customer_total']
                    . '. Customer confirmation is required again.'
                );
            }

            /*
             * Snapshot kadar dan jumlah fee ketika Award.
             */
            $snapshot = $this->platformFeeService->snapshotForAward(
                $item,
                (string) $quotation->amount
            );

            $now = now();

            $item->forceFill([
                'status' => CustomDelivery::STATUS_AWARDED,
                'winning_quotation_id' => $quotation->quotation_id,
                'assigned_runner_account_id' => $runner->id,
                'awarded_at' => $now,
                'assigned_at' => $now,
                'platform_fee_rate' => $snapshot['fee_rate'],
                'platform_fee_amount' => $snapshot['platform_fee'],
                'customer_total' => $snapshot['customer_total'],
                'fee_debit_status' => CustomDelivery::FEE_DEBIT_NOT_DUE,
            ])->save();

            $quotation->forceFill([
                'status' => CustomDeliveryQuotation::STATUS_ACCEPTED,
                'accepted_at' => $now,
            ])->save();

            CustomDeliveryQuotation::query()
                ->where(
                    'custom_delivery_id',
                    $item->custom_delivery_id
                )
                ->where(
                    'quotation_id',
                    '!=',
                    $quotation->quotation_id
                )
                ->where(
                    'status',
                    CustomDeliveryQuotation::STATUS_SUBMITTED
                )
                ->update([
                    'status' => CustomDeliveryQuotation::STATUS_NOT_SELECTED,
                    'updated_at' => $now,
                ]);

            return [
                'expired' => false,
                'delivery' => $item->refresh(),
            ];
        }, 3);

        if ($result['expired']) {
            throw new DomainException(
                'This Custom Delivery has expired.'
            );
        }

        return $result['delivery'];
    }

    /**
     * Luputkan request dan quotation yang masih dihantar.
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
            ->where(
                'custom_delivery_id',
                $item->custom_delivery_id
            )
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
