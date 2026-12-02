<?php

namespace App\Services\CustomDelivery;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\RunnerPublicProfile;
use DomainException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CustomDeliveryCreationService
{
    private const MAX_EXPIRY_HOURS = 24;

    public function create(
        Account $customer,
        array $data
    ): CustomDelivery {
        if (
            $customer->status !== 'ACTIVE'
            || $customer->role !== 'USER'
        ) {
            throw new DomainException(
                'Only active user accounts may create Custom Delivery requests.'
            );
        }

        $description = trim(
            (string) ($data['description'] ?? '')
        );

        if ($description === '') {
            throw new DomainException('Description is required.');
        }

        if (mb_strlen($description) > 10000) {
            throw new DomainException('Description is too long.');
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

    private function isEligibleRunner(Account $account): bool
    {
        return $account->status === 'ACTIVE'
            && $account->runner_status
                === Account::RUNNER_STATUS_APPROVED;
    }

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

        if (
            !array_key_exists('latitude', $location)
            || !array_key_exists('longitude', $location)
        ) {
            throw new DomainException(
                $label . ' GPS coordinates are required.'
            );
        }

        $latitude = $location['latitude'];
        $longitude = $location['longitude'];

        if (
            !is_numeric($latitude)
            || !is_numeric($longitude)
        ) {
            throw new DomainException(
                $label . ' GPS coordinates are invalid.'
            );
        }

        $latitude = (float) $latitude;
        $longitude = (float) $longitude;

        if (
            !is_finite($latitude)
            || !is_finite($longitude)
            || $latitude < -90
            || $latitude > 90
            || $longitude < -180
            || $longitude > 180
        ) {
            throw new DomainException(
                $label . ' GPS coordinates are outside valid ranges.'
            );
        }

        $normalised = [
            'address' => $address,
            'latitude' => $latitude,
            'longitude' => $longitude,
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
