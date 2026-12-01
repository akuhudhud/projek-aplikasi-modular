<?php

namespace App\Services;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Models\RunnerPublicProfile;
use DomainException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CustomDeliveryService
{
    private const MAX_EXPIRY_HOURS = 24;

    public function __construct(
        private readonly CreditWalletService $creditWalletService,
        private readonly PlatformFeeService $platformFeeService
    ) {
    }

    /**
     * Create one Custom Delivery record.
     *
     * The same custom_delivery_id is retained throughout
     * quotation, award, execution and completion.
     */
    public function create(
        Account $customer,
        array $data
    ): CustomDelivery {
        $description = trim(
            (string) ($data['description'] ?? '')
        );

        if ($description === '') {
            throw new DomainException(
                'Description is required.'
            );
        }

        if (mb_strlen($description) > 10000) {
            throw new DomainException(
                'Description is too long.'
            );
        }

        $pickup = $this->validateLocation(
            $data['pickup_location_snapshot'] ?? null,
            'Pickup'
        );

        $delivery = $this->validateLocation(
            $data['delivery_location_snapshot'] ?? null,
            'Delivery'
        );

        $expiresAt = $this->resolveExpiry(
            $data['expires_at'] ?? null
        );

        $targetRunnerSlug = isset($data['target_runner_slug'])
            ? strtolower(trim((string) $data['target_runner_slug']))
            : null;

        return DB::transaction(function () use (
            $customer,
            $description,
            $pickup,
            $delivery,
            $expiresAt,
            $targetRunnerSlug
        ): CustomDelivery {
            $targetRunnerId = null;

            if ($targetRunnerSlug !== null && $targetRunnerSlug !== '') {
                $profile = RunnerPublicProfile::query()
                    ->where('public_slug', $targetRunnerSlug)
                    ->where('is_published', true)
                    ->lockForUpdate()
                    ->first();

                if (!$profile) {
                    throw new DomainException(
                        'The selected Runner profile is unavailable.'
                    );
                }

                $targetRunner = Account::query()
                    ->whereKey($profile->account_id)
                    ->lockForUpdate()
                    ->first();

                if (
                    !$targetRunner
                    || !$this->isEligibleRunner($targetRunner)
                ) {
                    throw new DomainException(
                        'The selected Runner is unavailable.'
                    );
                }

                if ($targetRunner->id === $customer->id) {
                    throw new DomainException(
                        'You cannot create a request for your own Runner account.'
                    );
                }

                $targetRunnerId = $targetRunner->id;
            }

            return CustomDelivery::query()->create([
                'custom_delivery_id' => (string) Str::uuid(),
                'customer_account_id' => $customer->id,
                'target_runner_account_id' => $targetRunnerId,
                'assigned_runner_account_id' => null,
                'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
                'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
                'description' => $description,
                'pickup_location_snapshot' => $pickup,
                'delivery_location_snapshot' => $delivery,
                'status' => CustomDelivery::STATUS_OPEN,
                'expires_at' => $expiresAt,
                'fee_debit_status' => CustomDelivery::FEE_DEBIT_NOT_DUE,
            ]);
        }, 3);
    }

    /**
     * List open Custom Deliveries available to an eligible Runner.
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
                    ->orWhere(
                        'target_runner_account_id',
                        $runner->id
                    );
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
     * List Custom Deliveries created by a customer.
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
     * List awarded or assigned Custom Deliveries belonging to a Runner.
     *
     * This method deliberately does not require positive Credit.
     * An accepted task must remain accessible even if the balance
     * later becomes zero or negative.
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
                CustomDelivery::STATUS_IN_PROGRESS,
                CustomDelivery::STATUS_COMPLETED,
            ])
            ->orderByDesc('created_at')
            ->orderBy('custom_delivery_id')
            ->paginate($perPage);
    }

    /**
     * Retrieve one Custom Delivery for an authorised participant.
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
            throw (new ModelNotFoundException())
                ->setModel(CustomDelivery::class, [
                    $customDeliveryId,
                ]);
        }

        $isCustomer =
            $item->customer_account_id === $account->id;

        $isTargetRunner =
            $item->target_runner_account_id === $account->id;

        $isAssignedRunner =
            $item->assigned_runner_account_id === $account->id;

        if (!$isCustomer && !$isTargetRunner && !$isAssignedRunner) {
            throw (new ModelNotFoundException())
                ->setModel(CustomDelivery::class, [
                    $customDeliveryId,
                ]);
        }

        return $item;
    }

    /**
     * Submit a Runner quotation.
     *
     * A Runner must have positive Credit at submission time.
     */
    public function submitQuotation(
        Account $runner,
        string $customDeliveryId,
        string $amount,
        ?string $message = null
    ): CustomDeliveryQuotation {
        $amount = trim($amount);

        if (!preg_match('/^\d{1,10}(?:\.\d{1,2})?$/', $amount)) {
            throw new DomainException(
                'Quotation amount is invalid.'
            );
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

        return DB::transaction(function () use (
            $runner,
            $customDeliveryId,
            $breakdown,
            $message
        ): CustomDeliveryQuotation {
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

            $this->expireLockedDeliveryIfDue($item);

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
                ->where(
                    'custom_delivery_id',
                    $item->custom_delivery_id
                )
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

            return CustomDeliveryQuotation::query()->create([
                'quotation_id' => (string) Str::uuid(),
                'custom_delivery_id' => $item->custom_delivery_id,
                'runner_account_id' => $lockedRunner->id,
                'amount' => $breakdown['quotation_amount'],
                'currency' => 'MYR',
                'message' => $message,
                'status' => CustomDeliveryQuotation::STATUS_SUBMITTED,
            ]);
        }, 3);
    }

    /**
     * Withdraw a submitted quotation while the request remains open.
     */
    public function withdrawQuotation(
        Account $runner,
        string $customDeliveryId,
        string $quotationId
    ): CustomDeliveryQuotation {
        return DB::transaction(function () use (
            $runner,
            $customDeliveryId,
            $quotationId
        ): CustomDeliveryQuotation {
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

            $this->expireLockedDeliveryIfDue($item);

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
                    ->setModel(CustomDeliveryQuotation::class, [
                        $quotationId,
                    ]);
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

            return $quotation->refresh();
        }, 3);
    }

    /**
     * Calculate the customer-visible quotation + Platform Fee total.
     */
    public function previewQuotation(
        string $customDeliveryId,
        string $quotationId
    ): array {
        $item = CustomDelivery::query()
            ->whereKey($customDeliveryId)
            ->first();

        if (!$item) {
            throw (new ModelNotFoundException())
                ->setModel(CustomDelivery::class, [
                    $customDeliveryId,
                ]);
        }

        $quotation = CustomDeliveryQuotation::query()
            ->whereKey($quotationId)
            ->where(
                'custom_delivery_id',
                $item->custom_delivery_id
            )
            ->first();

        if (!$quotation) {
            throw (new ModelNotFoundException())
                ->setModel(CustomDeliveryQuotation::class, [
                    $quotationId,
                ]);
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
     * Award a quotation without creating a Core Task.
     *
     * confirmedFeeRate must be the fee rate shown to and confirmed
     * by the customer during the preview step.
     *
     * If the rate changed before Award, this method throws and the
     * caller must return a fresh breakdown for customer confirmation.
     */
    public function awardQuotation(
        Account $customer,
        string $customDeliveryId,
        string $quotationId,
        string $confirmedFeeRate
    ): CustomDelivery {
        return DB::transaction(function () use (
            $customer,
            $customDeliveryId,
            $quotationId,
            $confirmedFeeRate
        ): CustomDelivery {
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

            if ($item->customer_account_id !== $customer->id) {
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

            // Idempotent retry: the same Award returns the same delivery.
            if ($item->status === CustomDelivery::STATUS_AWARDED) {
                if (
                    $item->winning_quotation_id !== $quotation->quotation_id
                ) {
                    throw new DomainException(
                        'Another quotation has already been awarded.'
                    );
                }

                return $item->refresh();
            }

            $this->expireLockedDeliveryIfDue($item);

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

            // Lock/read the current fee setting inside this Award transaction.
            $setting = $this->platformFeeService->getCurrentSetting();

            $currentRate = (string) $setting->fee_rate;

            try {
                $confirmedBreakdown = $this->platformFeeService
                    ->calculateBreakdown(
                        (string) $quotation->amount,
                        $confirmedFeeRate
                    );
            } catch (\InvalidArgumentException $exception) {
                throw new DomainException(
                    'The confirmed Platform Fee rate is invalid.',
                    previous: $exception
                );
            }

            $normalisedConfirmedRate =
                $confirmedBreakdown['fee_rate'];

            $currentBreakdown = $this->platformFeeService
                ->calculateBreakdown(
                    (string) $quotation->amount,
                    $currentRate
                );

            if (
                $normalisedConfirmedRate
                !== $currentBreakdown['fee_rate']
            ) {
                throw new DomainException(
                    'Platform Fee has changed. New total: RM'
                    . $currentBreakdown['customer_total']
                    . '. Customer confirmation is required again.'
                );
            }

            // Saves the fee rate and amount as immutable Award snapshots.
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

            return $item->refresh();
        }, 3);
    }

    /**
     * Expire one request while its row is locked.
     */
    private function expireLockedDeliveryIfDue(
        CustomDelivery $item
    ): bool {
        if (
            $item->status !== CustomDelivery::STATUS_OPEN
            || $item->expires_at === null
            || $item->expires_at->isFuture()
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

    /**
     * Positive Credit is required for new work only.
     */
    private function assertRunnerCanAcceptNewWork(
        Account $runner
    ): void {
        if (!$this->isEligibleRunner($runner)) {
            throw new DomainException(
                'Only active and approved Runners may browse available tasks.'
            );
        }

        if (!$this->creditWalletService->hasPositiveBalance(
            $runner->id
        )) {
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

    /**
     * Validate and normalise a location snapshot.
     */
    private function validateLocation(
        mixed $location,
        string $label
    ): array {
        if (!is_array($location)) {
            throw new DomainException(
                $label . ' location is required.'
            );
        }

        $address = trim(
            (string) ($location['address'] ?? '')
        );

        if ($address === '' || mb_strlen($address) > 2000) {
            throw new DomainException(
                $label . ' address is invalid.'
            );
        }

        $normalised = [
            'address' => $address,
        ];

        foreach (['contact_name', 'phone'] as $field) {
            if (!array_key_exists($field, $location)) {
                continue;
            }

            $value = $location[$field];

            if ($value === null || $value === '') {
                $normalised[$field] = null;
                continue;
            }

            if (!is_string($value)) {
                throw new DomainException(
                    $label . ' ' . $field . ' is invalid.'
                );
            }

            $value = trim($value);

            $maxLength = $field === 'contact_name' ? 150 : 30;

            if (mb_strlen($value) > $maxLength) {
                throw new DomainException(
                    $label . ' ' . $field . ' is too long.'
                );
            }

            $normalised[$field] = $value;
        }

        return $normalised;
    }

    /**
     * Default expiry is 24 hours.
     * A supplied expiry cannot exceed 24 hours from creation.
     */
    private function resolveExpiry(mixed $expiresAt): Carbon
    {
        $now = now();

        if ($expiresAt === null || $expiresAt === '') {
            return $now->copy()->addHours(
                self::MAX_EXPIRY_HOURS
            );
        }

        try {
            $expiry = Carbon::parse($expiresAt);
        } catch (\Throwable $exception) {
            throw new DomainException(
                'Request expiry date and time are invalid.',
                previous: $exception
            );
        }

        if ($expiry->lessThanOrEqualTo($now)) {
            throw new DomainException(
                'Request expiry must be in the future.'
            );
        }

        if (
            $expiry->greaterThan(
                $now->copy()->addHours(self::MAX_EXPIRY_HOURS)
            )
        ) {
            throw new DomainException(
                'Request expiry cannot exceed 24 hours.'
            );
        }

        return $expiry;
    }
}
