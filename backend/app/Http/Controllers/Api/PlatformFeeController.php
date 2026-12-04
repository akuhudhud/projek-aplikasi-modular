<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Services\PlatformFeeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use InvalidArgumentException;

class PlatformFeeController extends Controller
{
    public function __construct(
        private readonly PlatformFeeService $platformFeeService
    ) {
    }

    public function show(): JsonResponse
    {
        $setting = $this->platformFeeService->getCurrentSetting();

        return response()->json([
            'success' => true,
            'data' => [
                'fee_rate' => $setting->fee_rate,
                'updated_by_account_id' => $setting->updated_by_account_id,
                'updated_at' => $setting->updated_at,
            ],
        ]);
    }

    public function history(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'limit' => ['nullable', 'integer', 'min:1', 'max:200'],
        ]);

        $history = $this->platformFeeService->history(
            (int) ($validated['limit'] ?? 50)
        );

        return response()->json([
            'success' => true,
            'data' => [
                'items' => $history,
            ],
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'fee_rate' => [
                'required',
                'string',
                'regex:/^\d{1,3}(?:\.\d{1,4})?$/',
            ],
            'reason' => [
                'nullable',
                'string',
                'max:1000',
            ],
        ]);

        $actor = $request->attributes->get('account');

        if (!$actor instanceof Account) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated.',
            ], 401);
        }

        try {
            $setting = $this->platformFeeService->updateRate(
                $actor,
                $validated['fee_rate'],
                $validated['reason'] ?? null
            );
        } catch (InvalidArgumentException $exception) {
            return response()->json([
                'success' => false,
                'message' => $exception->getMessage(),
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'Platform Fee berjaya dikemas kini.',
            'data' => [
                'fee_rate' => $setting->fee_rate,
                'updated_by_account_id' => $setting->updated_by_account_id,
                'updated_at' => $setting->updated_at,
            ],
        ]);
    }
}
