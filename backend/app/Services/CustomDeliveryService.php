<?php

namespace App\Services;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Services\CustomDelivery\CustomDeliveryAwardService;
use App\Services\CustomDelivery\CustomDeliveryCreationService;
use App\Services\CustomDelivery\CustomDeliveryQueryService;
use App\Services\CustomDelivery\CustomDeliveryQuotationService;

class CustomDeliveryService
{
    public function __construct(
        private readonly CustomDeliveryCreationService $creationService,
        private readonly CustomDeliveryQueryService $queryService,
        private readonly CustomDeliveryQuotationService $quotationService,
        private readonly CustomDeliveryAwardService $awardService,
    ) {
    }

    public function create(
        Account $customer,
        array $data
    ): CustomDelivery {
        return $this->creationService->create($customer, $data);
    }

    public function availableForRunner(
        Account $runner,
        int $perPage = 25
    ) {
        return $this->queryService->availableForRunner(
            $runner,
            $perPage
        );
    }

    public function findAvailableForRunner(
        Account $runner,
        string $customDeliveryId
    ): CustomDelivery {
        return $this->queryService->findAvailableForRunner(
            $runner,
            $customDeliveryId
        );
    }

    public function forCustomer(
        Account $customer,
        int $perPage = 25
    ) {
        return $this->queryService->forCustomer(
            $customer,
            $perPage
        );
    }

    public function activeCountForCustomer(Account $customer): int
    {
        return $this->queryService->activeCountForCustomer($customer);
    }

    public function forRunner(
        Account $runner,
        int $perPage = 25
    ) {
        return $this->queryService->forRunner(
            $runner,
            $perPage
        );
    }

    public function completedCountForRunner(Account $runner): int
    {
        return $this->queryService->completedCountForRunner($runner);
    }

    public function historyForRunner(
        Account $runner,
        int $perPage = 25
    ) {
        return $this->queryService->historyForRunner(
            $runner,
            $perPage
        );
    }

    public function findForParticipant(
        Account $account,
        string $customDeliveryId
    ): CustomDelivery {
        return $this->queryService->findForParticipant(
            $account,
            $customDeliveryId
        );
    }

    public function submitQuotation(
        Account $runner,
        string $customDeliveryId,
        string $amount,
        ?string $message = null
    ): CustomDeliveryQuotation {
        return $this->quotationService->submit(
            $runner,
            $customDeliveryId,
            $amount,
            $message
        );
    }

    public function withdrawQuotation(
        Account $runner,
        string $customDeliveryId,
        string $quotationId
    ): CustomDeliveryQuotation {
        return $this->quotationService->withdraw(
            $runner,
            $customDeliveryId,
            $quotationId
        );
    }

    public function previewQuotation(
        string $customDeliveryId,
        string $quotationId
    ): array {
        return $this->quotationService->preview(
            $customDeliveryId,
            $quotationId
        );
    }

    public function awardQuotation(
        Account $customer,
        string $customDeliveryId,
        string $quotationId,
        string $confirmedFeeRate
    ): CustomDelivery {
        return $this->awardService->award(
            $customer,
            $customDeliveryId,
            $quotationId,
            $confirmedFeeRate
        );
    }
}
