<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\CustomDelivery;
use App\Services\CustomDeliveryLifecycleService;
use App\Services\CustomDeliveryService;
use DomainException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

class CustomDeliveryLifecycleController extends Controller
{
    public function __construct(
        private readonly CustomDeliveryLifecycleService $lifecycleService,
        private readonly CustomDeliveryService $customDeliveryService
    ) {
    }

    public function start(
        Request $request,
        string $customDeliveryId
    ): JsonResponse {
        $account = $this->account($request);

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

    public function arrivePickup(
        Request $request,
        string $customDeliveryId
    ): JsonResponse {
        $account = $this->account($request);

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        try {
            $validated = $request->validate([
                'latitude' => ['required', 'numeric', 'between:-90,90'],
                'longitude' => ['required', 'numeric', 'between:-180,180'],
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

    public function confirmPickup(
        Request $request,
        string $customDeliveryId
    ): JsonResponse {
        $account = $this->account($request);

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

    public function arriveDrop(
        Request $request,
        string $customDeliveryId
    ): JsonResponse {
        $account = $this->account($request);

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        try {
            $validated = $request->validate([
                'latitude' => ['required', 'numeric', 'between:-90,90'],
                'longitude' => ['required', 'numeric', 'between:-180,180'],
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

    public function complete(
        Request $request,
        string $customDeliveryId
    ): JsonResponse {
        $account = $this->account($request);

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        $validated = $request->validate([
            'completion_proof' => [
                'required',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:5120',
            ],
        ]);

        $proofPath = $request->file('completion_proof')
            ->store('custom-delivery-proofs', 'local');

        if (!$proofPath) {
            return $this->error(
                'Gambar bukti gagal disimpan.',
                500
            );
        }

        try {
            $delivery = $this->lifecycleService->complete(
                $account,
                $customDeliveryId,
                $proofPath
            );

            return $this->success(
                'Tugasan selesai. Platform Fee telah diproses.',
                $delivery
            );
        } catch (DomainException $exception) {
            Storage::disk('local')->delete($proofPath);

            return $this->error(
                $exception->getMessage(),
                422
            );
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($proofPath);
            report($exception);

            return $this->error(
                'Tidak berjaya menyelesaikan tugasan.',
                500
            );
        }
    }

    /**
     * Paparan bukti gambar hanya untuk Customer atau Runner
     * yang ditugaskan. Fail tidak diberikan sebagai URL awam.
     */
    public function showCompletionProof(
        Request $request,
        string $customDeliveryId
    ): Response|JsonResponse {
        $account = $this->account($request);

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        try {
            $delivery = $this->customDeliveryService
                ->findForParticipant($account, $customDeliveryId);

            $isCustomer = $delivery->customer_account_id === $account->id;
            $isAssignedRunner =
                $delivery->assigned_runner_account_id === $account->id;

            if (!$isCustomer && !$isAssignedRunner) {
                return $this->error(
                    'Anda tidak dibenarkan melihat bukti tugasan ini.',
                    403
                );
            }

            if (
                $delivery->status !== CustomDelivery::STATUS_COMPLETED
                || !$delivery->completion_proof_path
            ) {
                return $this->error(
                    'Bukti gambar belum tersedia.',
                    404
                );
            }

            $disk = Storage::disk('local');
            $path = $delivery->completion_proof_path;

            if (!$disk->exists($path)) {
                return $this->error(
                    'Fail bukti gambar tidak dijumpai.',
                    404
                );
            }

            $contents = $disk->get($path);

            if (!is_string($contents)) {
                return $this->error(
                    'Bukti gambar tidak dapat dipaparkan.',
                    500
                );
            }

            $mimeType = $disk->mimeType($path) ?: 'application/octet-stream';

            if (!in_array($mimeType, [
                'image/jpeg',
                'image/png',
                'image/webp',
            ], true)) {
                return $this->error(
                    'Format bukti gambar tidak disokong.',
                    415
                );
            }

            return response($contents, 200, [
                'Content-Type' => $mimeType,
                'Content-Disposition' => 'inline',
                'Content-Length' => (string) strlen($contents),
                'Cache-Control' => 'private, no-store, max-age=0',
                'Pragma' => 'no-cache',
                'X-Content-Type-Options' => 'nosniff',
            ]);
        } catch (ModelNotFoundException) {
            return $this->error(
                'Custom Delivery tidak dijumpai.',
                404
            );
        } catch (Throwable $exception) {
            report($exception);

            return $this->error(
                'Tidak berjaya mendapatkan bukti gambar.',
                500
            );
        }
    }

    private function account(Request $request): ?Account
    {
        $account = $request->attributes->get('account');

        return $account instanceof Account ? $account : null;
    }

    private function success(
        string $message,
        CustomDelivery $delivery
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
