<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\CustomDeliveryLifecycleService;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Throwable;

class CustomDeliveryLifecycleController extends Controller
{
    public function __construct(
        private readonly CustomDeliveryLifecycleService $lifecycleService
    ) {
    }

    /**
     * POST /custom-deliveries/{customDeliveryId}/start
     */
    public function start(
        Request $request,
        string $customDeliveryId
    ): JsonResponse {
        $account = $request->attributes->get('account');

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        try {
            $delivery = $this->lifecycleService->start(
                $account,
                $customDeliveryId
            );

            return $this->success(
                'Tugasan telah dimulakan. Sila bergerak ke lokasi Pickup.',
                $delivery
            );
        } catch (DomainException $exception) {
            return $this->error($exception->getMessage(), 422);
        } catch (Throwable $exception) {
            report($exception);

            return $this->error(
                'Tidak berjaya memulakan tugasan.',
                500
            );
        }
    }

    /**
     * POST /custom-deliveries/{customDeliveryId}/arrive-pickup
     */
    public function arrivePickup(
        Request $request,
        string $customDeliveryId
    ): JsonResponse {
        $account = $request->attributes->get('account');

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        try {
            $validated = $request->validate([
                'latitude' => [
                    'required',
                    'numeric',
                    'between:-90,90',
                ],
                'longitude' => [
                    'required',
                    'numeric',
                    'between:-180,180',
                ],
            ]);

            $delivery = $this->lifecycleService->arrivePickup(
                $account,
                $customDeliveryId,
                (float) $validated['latitude'],
                (float) $validated['longitude']
            );

            return $this->success(
                'Ketibaan di Pickup telah direkodkan.',
                $delivery
            );
        } catch (ValidationException $exception) {
            throw $exception;
        } catch (DomainException $exception) {
            return $this->error($exception->getMessage(), 422);
        } catch (Throwable $exception) {
            report($exception);

            return $this->error(
                'Tidak berjaya merekod ketibaan Pickup.',
                500
            );
        }
    }

    /**
     * POST /custom-deliveries/{customDeliveryId}/confirm-pickup
     */
    public function confirmPickup(
        Request $request,
        string $customDeliveryId
    ): JsonResponse {
        $account = $request->attributes->get('account');

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        try {
            $delivery = $this->lifecycleService->confirmPickup(
                $account,
                $customDeliveryId
            );

            return $this->success(
                'Barang telah disahkan diambil. Sila bergerak ke lokasi Drop.',
                $delivery
            );
        } catch (DomainException $exception) {
            return $this->error($exception->getMessage(), 422);
        } catch (Throwable $exception) {
            report($exception);

            return $this->error(
                'Tidak berjaya mengesahkan pengambilan barang.',
                500
            );
        }
    }

    /**
     * POST /custom-deliveries/{customDeliveryId}/arrive-drop
     */
    public function arriveDrop(
        Request $request,
        string $customDeliveryId
    ): JsonResponse {
        $account = $request->attributes->get('account');

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        try {
            $validated = $request->validate([
                'latitude' => [
                    'required',
                    'numeric',
                    'between:-90,90',
                ],
                'longitude' => [
                    'required',
                    'numeric',
                    'between:-180,180',
                ],
            ]);

            $delivery = $this->lifecycleService->arriveDrop(
                $account,
                $customDeliveryId,
                (float) $validated['latitude'],
                (float) $validated['longitude']
            );

            return $this->success(
                'Ketibaan di Drop telah direkodkan.',
                $delivery
            );
        } catch (ValidationException $exception) {
            throw $exception;
        } catch (DomainException $exception) {
            return $this->error($exception->getMessage(), 422);
        } catch (Throwable $exception) {
            report($exception);

            return $this->error(
                'Tidak berjaya merekod ketibaan Drop.',
                500
            );
        }
    }

    /**
     * POST /custom-deliveries/{customDeliveryId}/complete
     */
    public function complete(
        Request $request,
        string $customDeliveryId
    ): JsonResponse {
        $account = $request->attributes->get('account');

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        try {
            $validated = $request->validate([
                'completion_proof_path' => [
                    'required',
                    'string',
                    'max:512',
                ],
            ]);

            $delivery = $this->lifecycleService->complete(
                $account,
                $customDeliveryId,
                $validated['completion_proof_path']
            );

            return $this->success(
                'Tugasan selesai. Platform Fee telah diproses.',
                $delivery
            );
        } catch (ValidationException $exception) {
            throw $exception;
        } catch (DomainException $exception) {
            return $this->error($exception->getMessage(), 422);
        } catch (Throwable $exception) {
            report($exception);

            return $this->error(
                'Tidak berjaya menyelesaikan tugasan.',
                500
            );
        }
    }

    private function success(
        string $message,
        $delivery
    ): JsonResponse {
        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => [
                'custom_delivery' => $delivery->only([
                    'custom_delivery_id',
                    'status',
                    'started_at',
                    'pickup_arrived_at',
                    'pickup_latitude',
                    'pickup_longitude',
                    'picked_up_at',
                    'drop_arrived_at',
                    'drop_latitude',
                    'drop_longitude',
                    'completed_at',
                    'completion_proof_path',
                    'fee_debit_status',
                    'fee_debited_at',
                ]),
            ],
        ]);
    }

    private function error(
        string $message,
        int $status
    ): JsonResponse {
        return response()->json([
            'success' => false,
            'message' => $message,
        ], $status);
    }
}
