<?php

namespace App\Services;

use App\Models\Account;
use App\Models\CustomDelivery;
use DomainException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

class CustomDeliveryLifecycleService
{
    public function __construct(
        private readonly CreditWalletService $creditWalletService
    ) {
    }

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

        $result = DB::transaction(function () use (
            $runner,
            $customDeliveryId,
            $completionProofPath
        ): array {
            $delivery = $this->lockAssignedDelivery(
                $runner,
                $customDeliveryId
            );

            /*
             * Retry selepas tugasan selesai:
             * Bukti asal dikekalkan.
             */
            if ($delivery->status === CustomDelivery::STATUS_COMPLETED) {
                return [
                    'delivery' => $delivery,
                    'discard_proof' =>
                        $delivery->completion_proof_path
                        !== $completionProofPath,
                ];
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

            return [
                'delivery' => $delivery->refresh(),
                'discard_proof' => false,
            ];
        }, 3);

        if ($result['discard_proof']) {
            Storage::disk('local')->delete($completionProofPath);
        }

        /*
         * Potongan Credit dibuat selepas transaksi penyelesaian
         * tugasan sudah commit.
         *
         * Kegagalan debit tidak boleh membatalkan status COMPLETED.
         */
        try {
            $this->creditWalletService->debitPlatformFee(
                $customDeliveryId
            );
        } catch (Throwable $exception) {
            report($exception);

            /*
             * Rekod tunggakan supaya Runner disekat daripada
             * menerima tugasan baharu sehingga fee berjaya dibayar.
             */
            CustomDelivery::query()
                ->whereKey($customDeliveryId)
                ->where('status', CustomDelivery::STATUS_COMPLETED)
                ->update([
                    'fee_debit_status' =>
                        CustomDelivery::FEE_DEBIT_PENDING,
                    'fee_debited_at' => null,
                    'updated_at' => now(),
                ]);
        }

        return CustomDelivery::query()
            ->whereKey($customDeliveryId)
            ->firstOrFail();
    }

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

        if ($delivery->assigned_runner_account_id !== $runner->id) {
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
