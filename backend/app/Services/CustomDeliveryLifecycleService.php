<?php

namespace App\Services;

use App\Models\Account;
use App\Models\CustomDelivery;
use DomainException;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class CustomDeliveryLifecycleService
{
    public function __construct(
        private readonly CreditWalletService $creditWalletService
    ) {
    }

    /**
     * Mula Tugasan.
     *
     * Runner mula bergerak menuju ke lokasi Pickup.
     * Status: TO_PICKUP
     */
    public function start(
        Account $runner,
        string $customDeliveryId
    ): CustomDelivery {
        return DB::transaction(function () use (
            $runner,
            $customDeliveryId
        ): CustomDelivery {
            $delivery = $this->lockAssignedDelivery(
                $runner,
                $customDeliveryId
            );

            // Idempotent retry jika tugasan sudah pernah dimulakan.
            if ($delivery->started_at !== null) {
                return $delivery;
            }

            if (!in_array($delivery->status, [
                CustomDelivery::STATUS_AWARDED,
                CustomDelivery::STATUS_ASSIGNED,
            ], true)) {
                throw new DomainException(
                    'Tugasan tidak boleh dimulakan dalam status semasa.'
                );
            }

            $delivery->forceFill([
                'status' => CustomDelivery::STATUS_TO_PICKUP,
                'started_at' => now(),
            ])->save();

            return $delivery->refresh();
        }, 3);
    }

    /**
     * Tiba di Pickup.
     *
     * Simpan masa dan koordinat GPS Pickup.
     * Status: ARRIVED_PICKUP
     */
    public function arrivePickup(
        Account $runner,
        string $customDeliveryId,
        float $latitude,
        float $longitude
    ): CustomDelivery {
        $this->validateCoordinates($latitude, $longitude);

        return DB::transaction(function () use (
            $runner,
            $customDeliveryId,
            $latitude,
            $longitude
        ): CustomDelivery {
            $delivery = $this->lockAssignedDelivery(
                $runner,
                $customDeliveryId
            );

            // Elak rekod ketibaan berganda.
            if ($delivery->pickup_arrived_at !== null) {
                return $delivery;
            }

            if ($delivery->status !== CustomDelivery::STATUS_TO_PICKUP) {
                throw new DomainException(
                    'Runner mesti memulakan perjalanan ke Pickup terlebih dahulu.'
                );
            }

            $delivery->forceFill([
                'status' => CustomDelivery::STATUS_ARRIVED_PICKUP,
                'pickup_arrived_at' => now(),
                'pickup_latitude' => $latitude,
                'pickup_longitude' => $longitude,
            ])->save();

            return $delivery->refresh();
        }, 3);
    }

    /**
     * Sahkan barang telah diambil.
     *
     * Runner menekan butang "Barang Telah Diambil".
     * Status: TO_DROP
     */
    public function confirmPickup(
        Account $runner,
        string $customDeliveryId
    ): CustomDelivery {
        return DB::transaction(function () use (
            $runner,
            $customDeliveryId
        ): CustomDelivery {
            $delivery = $this->lockAssignedDelivery(
                $runner,
                $customDeliveryId
            );

            // Elak pengesahan pengambilan berganda.
            if ($delivery->picked_up_at !== null) {
                return $delivery;
            }

            if (
                $delivery->status
                !== CustomDelivery::STATUS_ARRIVED_PICKUP
            ) {
                throw new DomainException(
                    'Runner mesti tiba di Pickup sebelum mengesahkan barang diambil.'
                );
            }

            $delivery->forceFill([
                'status' => CustomDelivery::STATUS_TO_DROP,
                'picked_up_at' => now(),
            ])->save();

            return $delivery->refresh();
        }, 3);
    }

    /**
     * Tiba di Drop.
     *
     * Simpan masa dan koordinat GPS Drop.
     * Status: ARRIVED_DROP
     */
    public function arriveDrop(
        Account $runner,
        string $customDeliveryId,
        float $latitude,
        float $longitude
    ): CustomDelivery {
        $this->validateCoordinates($latitude, $longitude);

        return DB::transaction(function () use (
            $runner,
            $customDeliveryId,
            $latitude,
            $longitude
        ): CustomDelivery {
            $delivery = $this->lockAssignedDelivery(
                $runner,
                $customDeliveryId
            );

            // Elak rekod ketibaan Drop berganda.
            if ($delivery->drop_arrived_at !== null) {
                return $delivery;
            }

            if ($delivery->status !== CustomDelivery::STATUS_TO_DROP) {
                throw new DomainException(
                    'Runner mesti mengesahkan barang diambil sebelum bergerak ke Drop.'
                );
            }

            $delivery->forceFill([
                'status' => CustomDelivery::STATUS_ARRIVED_DROP,
                'drop_arrived_at' => now(),
                'drop_latitude' => $latitude,
                'drop_longitude' => $longitude,
            ])->save();

            return $delivery->refresh();
        }, 3);
    }

    /**
     * Selesai Tugasan.
     *
     * Wajib tiba di Drop dan mempunyai gambar bukti.
     * Potongan Platform Fee berlaku selepas status COMPLETED.
     */
    public function complete(
        Account $runner,
        string $customDeliveryId,
        string $completionProofPath
    ): CustomDelivery {
        $completionProofPath = trim($completionProofPath);

        if (
            $completionProofPath === ''
            || mb_strlen($completionProofPath) > 512
        ) {
            throw new DomainException(
                'Gambar bukti penyelesaian tugasan diperlukan.'
            );
        }

        return DB::transaction(function () use (
            $runner,
            $customDeliveryId,
            $completionProofPath
        ): CustomDelivery {
            $delivery = $this->lockAssignedDelivery(
                $runner,
                $customDeliveryId
            );

            // Jika tugasan sudah selesai, pastikan potongan fee
            // dipanggil semula secara idempotent.
            if ($delivery->status === CustomDelivery::STATUS_COMPLETED) {
                $this->creditWalletService->debitPlatformFee(
                    $delivery->custom_delivery_id
                );

                return $delivery->refresh();
            }

            if ($delivery->status !== CustomDelivery::STATUS_ARRIVED_DROP) {
                throw new DomainException(
                    'Runner mesti tiba di Drop sebelum menyelesaikan tugasan.'
                );
            }

            if (
                $delivery->started_at === null
                || $delivery->pickup_arrived_at === null
                || $delivery->picked_up_at === null
                || $delivery->drop_arrived_at === null
            ) {
                throw new DomainException(
                    'Rekod perjalanan Pickup dan Drop belum lengkap.'
                );
            }

            $delivery->forceFill([
                'status' => CustomDelivery::STATUS_COMPLETED,
                'completed_at' => now(),
                'completion_proof_path' => $completionProofPath,
            ])->save();

            // Potong Platform Fee sekali sahaja.
            // Credit boleh menjadi negatif.
            $this->creditWalletService->debitPlatformFee(
                $delivery->custom_delivery_id
            );

            return $delivery->refresh();
        }, 3);
    }

    /**
     * Lock Custom Delivery dan sahkan pemilikan Runner.
     */
    private function lockAssignedDelivery(
        Account $runner,
        string $customDeliveryId
    ): CustomDelivery {
        $delivery = CustomDelivery::query()
            ->whereKey($customDeliveryId)
            ->lockForUpdate()
            ->first();

        if (!$delivery) {
            throw new DomainException(
                'Custom Delivery tidak dijumpai.'
            );
        }

        if (
            $delivery->assigned_runner_account_id !== $runner->id
        ) {
            throw new DomainException(
                'Runner tidak mempunyai kebenaran untuk tugasan ini.'
            );
        }

        $lockedRunner = Account::query()
            ->whereKey($runner->id)
            ->lockForUpdate()
            ->first();

        if (
            !$lockedRunner
            || $lockedRunner->status !== 'ACTIVE'
            || $lockedRunner->runner_status
                !== Account::RUNNER_STATUS_APPROVED
        ) {
            throw new DomainException(
                'Akaun Runner tidak aktif atau tidak diluluskan.'
            );
        }

        return $delivery;
    }

    /**
     * Validate GPS latitude and longitude.
     */
    private function validateCoordinates(
        float $latitude,
        float $longitude
    ): void {
        if (
            !is_finite($latitude)
            || !is_finite($longitude)
            || $latitude < -90
            || $latitude > 90
            || $longitude < -180
            || $longitude > 180
        ) {
            throw new DomainException(
                'Koordinat GPS tidak sah.'
            );
        }
    }
}
