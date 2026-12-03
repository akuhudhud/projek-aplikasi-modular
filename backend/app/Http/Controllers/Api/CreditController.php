<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CreditTopUpRequest;
use App\Models\CreditTransaction;
use App\Services\CreditTopUpService;
use App\Services\CreditWalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use RuntimeException;
use Symfony\Component\HttpFoundation\Response;

class CreditController extends Controller
{
    public function __construct(
        private readonly CreditWalletService $walletService,
        private readonly CreditTopUpService $topUpService
    ) {
    }

    public function balance(Request $request): JsonResponse
    {
        $account = $request->attributes->get('account');

        $wallet = $this->walletService->getOrCreateWallet(
            $account->id
        );

        return response()->json([
            'success' => true,
            'data' => [
                'balance' => $wallet->balance,
                'currency' => $wallet->currency,
                'status' => $wallet->status,
                'can_access_tasks' => $wallet->isActive()
                    && $this->walletService->hasPositiveBalance($account->id),
            ],
        ]);
    }

    public function transactions(Request $request): JsonResponse
    {
        $account = $request->attributes->get('account');

        $wallet = $this->walletService->getOrCreateWallet(
            $account->id
        );

        $validated = $request->validate([
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:100'],
        ]);

        $results = CreditTransaction::query()
            ->where('wallet_id', $wallet->wallet_id)
            ->latest()
            ->paginate(
                $validated['per_page'] ?? 20,
                ['*'],
                'page',
                $validated['page'] ?? 1
            );

        return response()->json([
            'success' => true,
            'data' => [
                'items' => $results->items(),
                'pagination' => [
                    'current_page' => $results->currentPage(),
                    'last_page' => $results->lastPage(),
                    'per_page' => $results->perPage(),
                    'total' => $results->total(),
                ],
            ],
        ]);
    }

    public function topUpRequests(Request $request): JsonResponse
    {
        $account = $request->attributes->get('account');

        $validated = $request->validate([
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:100'],
        ]);

        $results = CreditTopUpRequest::query()
            ->where('account_id', $account->id)
            ->latest()
            ->paginate(
                $validated['per_page'] ?? 20,
                ['*'],
                'page',
                $validated['page'] ?? 1
            );

        return response()->json([
            'success' => true,
            'data' => [
                'items' => $results->items(),
                'pagination' => [
                    'current_page' => $results->currentPage(),
                    'last_page' => $results->lastPage(),
                    'per_page' => $results->perPage(),
                    'total' => $results->total(),
                ],
            ],
        ]);
    }

    public function createTopUp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'amount' => [
                'required',
                'numeric',
                'gt:0',
                'regex:/^\d{1,10}(?:\.\d{1,2})?$/',
            ],
            'payment_reference' => [
                'nullable',
                'string',
                'max:100',
            ],
            'proof' => [
                'required',
                'file',
                'mimes:jpg,jpeg,png,pdf',
                'max:5120',
            ],
        ]);

        $account = $request->attributes->get('account');

        $path = $request->file('proof')->store(
            'credit-top-ups',
            'local'
        );

        if (!$path) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal menyimpan bukti pembayaran.',
            ], 500);
        }

        try {
            $topUp = $this->topUpService->createRequest(
                $account->id,
                (string) $validated['amount'],
                $path,
                $validated['payment_reference'] ?? null
            );
        } catch (RuntimeException $exception) {
            Storage::disk('local')->delete($path);

            return response()->json([
                'success' => false,
                'message' => $exception->getMessage(),
            ], 422);
        } catch (\Throwable $exception) {
            Storage::disk('local')->delete($path);

            throw $exception;
        }

        return response()->json([
            'success' => true,
            'message' => 'Permohonan Top Up berjaya dihantar.',
            'data' => [
                'top_up' => $topUp,
            ],
        ], 201);
    }

    public function adminTopUps(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => [
                'nullable',
                Rule::in([
                    'PENDING',
                    'APPROVED',
                    'REJECTED',
                    'ALL',
                ]),
            ],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:100'],
        ]);

        $query = CreditTopUpRequest::query()
            ->with([
                'account:id,profile_name,phone,email',
                'reviewer:id,profile_name',
            ]);

        $status = $validated['status'] ?? 'PENDING';

        if ($status !== 'ALL') {
            $query->where('status', $status);
        }

        $results = $query
            ->latest()
            ->paginate(
                $validated['per_page'] ?? 20,
                ['*'],
                'page',
                $validated['page'] ?? 1
            );

        return response()->json([
            'success' => true,
            'data' => [
                'items' => $results->items(),
                'pagination' => [
                    'current_page' => $results->currentPage(),
                    'last_page' => $results->lastPage(),
                    'per_page' => $results->perPage(),
                    'total' => $results->total(),
                ],
            ],
        ]);
    }

    public function showProof(string $topUpId): Response
    {
        $topUp = CreditTopUpRequest::query()
            ->whereKey($topUpId)
            ->firstOrFail();

        abort_unless(
            $topUp->proof_path !== null
            && Storage::disk('local')->exists($topUp->proof_path),
            404
        );

        return Storage::disk('local')->response(
            $topUp->proof_path
        );
    }

    public function approveTopUp(
        Request $request,
        string $topUpId
    ): JsonResponse {
        $reviewer = $request->attributes->get('account');

        try {
            $topUp = $this->topUpService->approve(
                $topUpId,
                $reviewer
            );
        } catch (RuntimeException $exception) {
            return response()->json([
                'success' => false,
                'message' => $exception->getMessage(),
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'Top Up berjaya diluluskan.',
            'data' => [
                'top_up' => $topUp,
            ],
        ]);
    }

    public function rejectTopUp(
        Request $request,
        string $topUpId
    ): JsonResponse {
        $validated = $request->validate([
            'reason' => [
                'required',
                'string',
                'min:3',
                'max:1000',
            ],
        ]);

        $reviewer = $request->attributes->get('account');

        try {
            $topUp = $this->topUpService->reject(
                $topUpId,
                $reviewer,
                $validated['reason']
            );
        } catch (RuntimeException $exception) {
            return response()->json([
                'success' => false,
                'message' => $exception->getMessage(),
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'Permohonan Top Up ditolak.',
            'data' => [
                'top_up' => $topUp,
            ],
        ]);
    }
}
