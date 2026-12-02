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

    /**
     * Senarai Custom Delivery yang boleh dilihat Runner.
     */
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
                'quotations as quotations_count' => function (
                    Builder $query
                ): void {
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
     * Butiran tugasan OPEN untuk Runner yang layak.
     *
     * Runner hanya menerima quotation miliknya sendiri.
     * Quotation Runner lain tidak didedahkan.
     */
    public function findAvailableForRunner(
        Account $runner,
        string $customDeliveryId
    ): CustomDelivery {
        $this->assertRunnerCanAcceptNewWork($runner);

        $delivery = CustomDelivery::query()
            ->with([
                'quotations' => function (
                    Builder $query
                ) use ($runner): void {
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

    /**
     * Senarai Custom Delivery milik Customer.
     */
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
     * Senarai tugasan Runner.
     *
     * Tugasan yang sudah diterima kekal boleh diakses
     * walaupun baki Credit menjadi sifar atau negatif.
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
                CustomDelivery::STATUS_COMPLETED,
            ])
            ->orderByDesc('created_at')
            ->orderBy('custom_delivery_id')
            ->paginate($perPage);
    }

    /**
     * Dapatkan satu Custom Delivery untuk peserta yang dibenarkan.
     */
    public function findForParticipant(
        Account $account,
        string $customDeliveryId
    ): CustomDelivery {
        $item = CustomDelivery::query()
            ->with([
                'quotations.runner:id,profile_name',
                'winningQuotation',
            ])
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

        return $item;
    }

    /**
     * Semak kelayakan Runner untuk tugasan baharu.
     */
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

    /**
     * Status Runner mesti ACTIVE dan APPROVED.
     */
    private function isEligibleRunner(Account $account): bool
    {
        return $account->status === 'ACTIVE'
            && $account->runner_status
                === Account::RUNNER_STATUS_APPROVED;
    }

    /**
     * Pulangkan 404 jika rekod tiada atau bukan milik peserta.
     */
    private function throwNotFound(string $customDeliveryId): never
    {
        throw (new ModelNotFoundException())
            ->setModel(CustomDelivery::class, [
                $customDeliveryId,
            ]);
    }
}
