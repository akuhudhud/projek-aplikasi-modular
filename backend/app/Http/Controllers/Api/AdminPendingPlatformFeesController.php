<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CustomDelivery;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Carbon;

class AdminPendingPlatformFeesController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'search' => ['nullable', 'string', 'max:150'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = CustomDelivery::query()
            ->with('assignedRunner:id,profile_name,phone')
            ->where(
                'custom_deliveries.status',
                CustomDelivery::STATUS_COMPLETED
            )
            ->where(
                'custom_deliveries.fee_debit_status',
                CustomDelivery::FEE_DEBIT_PENDING
            )
            ->whereNotNull('custom_deliveries.completed_at');

        if (!empty($filters['date_from'])) {
            $query->whereDate(
                'custom_deliveries.completed_at',
                '>=',
                $filters['date_from']
            );
        }

        if (!empty($filters['date_to'])) {
            $query->whereDate(
                'custom_deliveries.completed_at',
                '<=',
                $filters['date_to']
            );
        }

        if (!empty($filters['search'])) {
            $search = $filters['search'];

            $query->where(function (Builder $builder) use ($search): void {
                $builder->where(
                    'custom_deliveries.custom_delivery_id',
                    'like',
                    "%{$search}%"
                )->orWhereHas(
                    'assignedRunner',
                    function (Builder $runnerQuery) use ($search): void {
                        $runnerQuery->where(
                            'profile_name',
                            'like',
                            "%{$search}%"
                        )->orWhere(
                            'phone',
                            'like',
                            "%{$search}%"
                        );
                    }
                );
            });
        }

        $perPage = (int) ($filters['per_page'] ?? 20);

        $paginator = $query
            ->orderByDesc('custom_deliveries.completed_at')
            ->orderByDesc('custom_deliveries.custom_delivery_id')
            ->paginate($perPage);

        /** @var Collection<int, CustomDelivery> $deliveries */
        $deliveries = $paginator->getCollection();

        $items = $deliveries
            ->map(
                static function (CustomDelivery $delivery): array {
                    $completedAt = $delivery->completed_at;

                    return [
                        'custom_delivery_id' => $delivery->custom_delivery_id,
                        'runner_account_id' => $delivery->assigned_runner_account_id,
                        'runner_name' => $delivery->assignedRunner?->profile_name,
                        'runner_phone' => $delivery->assignedRunner?->phone,
                        'platform_fee_amount' => (float) $delivery->platform_fee_amount,
                        'currency' => 'MYR',
                        'completed_at' => $completedAt !== null
                            ? Carbon::parse($completedAt)->toISOString()
                            : null,
                        'fee_debit_status' => $delivery->fee_debit_status,
                    ];
                }
            )
            ->values();

        return response()->json([
            'success' => true,
            'data' => [
                'items' => $items,
                'pagination' => [
                    'current_page' => $paginator->currentPage(),
                    'per_page' => $paginator->perPage(),
                    'total' => $paginator->total(),
                    'last_page' => $paginator->lastPage(),
                ],
            ],
        ]);
    }
}
