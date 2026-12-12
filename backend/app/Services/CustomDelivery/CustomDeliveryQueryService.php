<?php

namespace App\Services\CustomDelivery;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Services\CreditWalletService;
use DomainException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;

class CustomDeliveryQueryService
{
    public function __construct(
        private readonly CreditWalletService $creditWalletService
    ) {
    }

    public function availableForRunner(
        Account $runner,
        int $perPage = 25
    ) {
        $this->assertRunnerCanAcceptNewWork($runner);

        $perPage = max(1, min($perPage, 100));

        return CustomDelivery::query()
            ->where('status', CustomDelivery::STATUS_OPEN)
            ->where(function (Builder $query) use ($runner): void {
                $query
                    ->whereNull('target_runner_account_id')
                    ->orWhere('target_runner_account_id', $runner->id);
            })
            ->where(function (Builder $query): void {
                $query
                    ->whereNull('expires_at')
                    ->orWhere('expires_at', '>', now());
            })
            ->withCount([
                'quotations as quotations_count' => function ($query): void {
                    /** @var Builder<CustomDeliveryQuotation> $query */
                    $query->where(
                        'status',
                        CustomDeliveryQuotation::STATUS_SUBMITTED
                    );
                },
            ])
            ->orderByDesc('created_at')
            ->orderBy('custom_delivery_id')
            ->paginate($perPage);
    }

    /**
     * Runner hanya menerima quotation miliknya sendiri.
     */
    public function findAvailableForRunner(
        Account $runner,
        string $customDeliveryId
    ): CustomDelivery {
        if (!$this->isEligibleRunner($runner)) {
            $this->throwNotFound($customDeliveryId);
        }

        $this->assertRunnerCanAcceptNewWork($runner);

        $delivery = CustomDelivery::query()
            ->with([
                'quotations' => function ($query) use ($runner): void {
                    /** @var Builder<CustomDeliveryQuotation> $query */
                    $query
                        ->where('runner_account_id', $runner->id)
                        ->with('runner:id,profile_name');
                },
            ])
            ->whereKey($customDeliveryId)
            ->where('status', CustomDelivery::STATUS_OPEN)
            ->where(function (Builder $query) use ($runner): void {
                $query
                    ->whereNull('target_runner_account_id')
                    ->orWhere('target_runner_account_id', $runner->id);
            })
            ->where(function (Builder $query): void {
                $query
                    ->whereNull('expires_at')
                    ->orWhere('expires_at', '>', now());
            })
            ->first();

        if (!$delivery) {
            $this->throwNotFound($customDeliveryId);
        }

        return $delivery;
    }

    public function forCustomer(
        Account $customer,
        int $perPage = 25
    ) {
        $perPage = max(1, min($perPage, 100));

        return CustomDelivery::query()
            ->where('customer_account_id', $customer->id)
            ->withCount('quotations')
            ->orderByDesc('created_at')
            ->orderBy('custom_delivery_id')
            ->paginate($perPage);
    }

    /**
     * Mengira semua Custom Delivery aktif milik seorang Customer.
     */
    public function activeCountForCustomer(Account $customer): int
    {
        return CustomDelivery::query()
            ->where('customer_account_id', $customer->id)
            ->whereIn('status', [
                CustomDelivery::STATUS_OPEN,
                CustomDelivery::STATUS_AWARDED,
                CustomDelivery::STATUS_ASSIGNED,
                CustomDelivery::STATUS_TO_PICKUP,
                CustomDelivery::STATUS_ARRIVED_PICKUP,
                CustomDelivery::STATUS_TO_DROP,
                CustomDelivery::STATUS_ARRIVED_DROP,
            ])
            ->count();
    }

    /**
     * Senarai tugasan aktif Runner.
     */
    public function forRunner(
        Account $runner,
        int $perPage = 25
    ) {
        if (!$this->isEligibleRunner($runner)) {
            throw new DomainException(
                'Only active and approved Runners may access their tasks.'
            );
        }

        $perPage = max(1, min($perPage, 100));

        return CustomDelivery::query()
            ->where('assigned_runner_account_id', $runner->id)
            ->whereIn('status', [
                CustomDelivery::STATUS_AWARDED,
                CustomDelivery::STATUS_ASSIGNED,
                CustomDelivery::STATUS_TO_PICKUP,
                CustomDelivery::STATUS_ARRIVED_PICKUP,
                CustomDelivery::STATUS_TO_DROP,
                CustomDelivery::STATUS_ARRIVED_DROP,
            ])
            ->orderByDesc('created_at')
            ->orderBy('custom_delivery_id')
            ->paginate($perPage);
    }

    /**
     * Mengira semua tugasan Runner yang telah selesai.
     * Tidak terhad kepada halaman pagination sejarah.
     */
    public function completedCountForRunner(Account $runner): int
    {
        if (!$this->isEligibleRunner($runner)) {
            throw new DomainException(
                'Only active and approved Runners may access their task history.'
            );
        }

        return CustomDelivery::query()
            ->where('assigned_runner_account_id', $runner->id)
            ->where('status', CustomDelivery::STATUS_COMPLETED)
            ->count();
    }

    /**
     * Sejarah tugasan Runner.
     */
    public function historyForRunner(
        Account $runner,
        int $perPage = 25
    ) {
        if (!$this->isEligibleRunner($runner)) {
            throw new DomainException(
                'Only active and approved Runners may access their task history.'
            );
        }

        $perPage = max(1, min($perPage, 100));

        return CustomDelivery::query()
            ->where('assigned_runner_account_id', $runner->id)
            ->whereIn('status', [
                CustomDelivery::STATUS_COMPLETED,
                CustomDelivery::STATUS_CANCELLED,
                CustomDelivery::STATUS_EXPIRED,
            ])
            ->orderByDesc('updated_at')
            ->orderBy('custom_delivery_id')
            ->paginate($perPage);
    }

    /**
     * Customer boleh melihat semua quotation.
     * Runner hanya boleh melihat quotation miliknya.
     */
    public function findForParticipant(
        Account $account,
        string $customDeliveryId
    ): CustomDelivery {
        $item = CustomDelivery::query()
            ->whereKey($customDeliveryId)
            ->first();

        if (!$item) {
            $this->throwNotFound($customDeliveryId);
        }

        $isCustomer =
            $item->customer_account_id === $account->id;

        $isTargetRunner =
            $item->target_runner_account_id === $account->id;

        $isAssignedRunner =
            $item->assigned_runner_account_id === $account->id;

        if (!$isCustomer && !$isTargetRunner && !$isAssignedRunner) {
            $this->throwNotFound($customDeliveryId);
        }

        if (
            !$isCustomer
            && $item->status === CustomDelivery::STATUS_OPEN
        ) {
            $this->assertRunnerCanAcceptNewWork($account);
        }

        $item->load([
            'winningQuotation',
            'quotations' => function ($query) use (
                $account,
                $isCustomer
            ): void {
                /** @var Builder<CustomDeliveryQuotation> $query */
                if (!$isCustomer) {
                    $query->where(
                        'runner_account_id',
                        $account->id
                    );
                }

                $query->with('runner:id,profile_name');
            },
        ]);

        return $item;
    }

    private function assertRunnerCanAcceptNewWork(
        Account $runner
    ): void {
        if (!$this->isEligibleRunner($runner)) {
            throw new DomainException(
                'Only active and approved Runners may browse available tasks.'
            );
        }

        if (!$this->creditWalletService->hasPositiveBalance($runner->id)) {
            throw new DomainException(
                'Positive Credit balance is required to browse available tasks.'
            );
        }
    }

    private function isEligibleRunner(Account $account): bool
    {
        return $account->status === 'ACTIVE'
            && $account->runner_status
                === Account::RUNNER_STATUS_APPROVED;
    }

    private function throwNotFound(string $customDeliveryId): never
    {
        throw (new ModelNotFoundException())
            ->setModel(CustomDelivery::class, [
                $customDeliveryId,
            ]);
    }
}
