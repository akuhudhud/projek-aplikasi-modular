<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use App\Models\CustomDelivery;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminFinanceController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
        ]);

        $transactions = CreditTransaction::query();

        $completedDeliveries = CustomDelivery::query()
            ->where(
                'custom_deliveries.status',
                CustomDelivery::STATUS_COMPLETED
            )
            ->whereNotNull('custom_deliveries.completed_at');

        $this->applyDateFilters(
            $transactions,
            $filters,
            'created_at'
        );

        $this->applyDateFilters(
            $completedDeliveries,
            $filters,
            'completed_at'
        );

        $platformIncome = (clone $transactions)
            ->where('type', CreditTransaction::TYPE_PLATFORM_FEE_DEBIT)
            ->where('direction', CreditTransaction::DIRECTION_DEBIT)
            ->sum('amount');

        $topUpTotal = (clone $transactions)
            ->where('type', CreditTransaction::TYPE_TOP_UP)
            ->where('direction', CreditTransaction::DIRECTION_CREDIT)
            ->sum('amount');

        $runnerIncome = (clone $completedDeliveries)
            ->join(
                'custom_delivery_quotations',
                'custom_deliveries.winning_quotation_id',
                '=',
                'custom_delivery_quotations.quotation_id'
            )
            ->sum('custom_delivery_quotations.amount');

        $pendingPlatformFees = (clone $completedDeliveries)
            ->where(
                'custom_deliveries.fee_debit_status',
                CustomDelivery::FEE_DEBIT_PENDING
            );

        $pendingPlatformFeesCount = (clone $pendingPlatformFees)
            ->count();

        $pendingPlatformFeesTotal = (clone $pendingPlatformFees)
            ->sum('custom_deliveries.platform_fee_amount');

        $runnerWallets = CreditWallet::query()
            ->whereHas('account', function (Builder $query): void {
                $query->where('role', 'USER')
                    ->where(
                        'runner_status',
                        Account::RUNNER_STATUS_APPROVED
                    );
            });

        $pendingTopUps = DB::table('credit_top_up_requests')
            ->where('status', 'PENDING')
            ->count();

        return response()->json([
            'success' => true,
            'data' => [
                'generated_at' => now()->toISOString(),
                'period' => [
                    'date_from' => $filters['date_from'] ?? null,
                    'date_to' => $filters['date_to'] ?? null,
                ],
                'platform_income' => (float) $platformIncome,
                'runner_income' => (float) $runnerIncome,
                'top_up_total' => (float) $topUpTotal,
                'completed_deliveries' => (clone $completedDeliveries)
                    ->count(),
                'pending_platform_fees_count' => $pendingPlatformFeesCount,
                'pending_platform_fees_total' => (float) $pendingPlatformFeesTotal,
                'runner_credit' => [
                    'wallet_count' => (clone $runnerWallets)->count(),
                    'total_balance' => (float) (clone $runnerWallets)
                        ->sum('balance'),
                    'negative_balance_count' => (clone $runnerWallets)
                        ->where('balance', '<', 0)
                        ->count(),
                ],
                'pending_top_ups' => $pendingTopUps,
            ],
        ]);
    }

    public function transactions(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'type' => ['nullable', 'string', 'max:40'],
            'direction' => ['nullable', 'in:CREDIT,DEBIT'],
            'search' => ['nullable', 'string', 'max:150'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = CreditTransaction::query()
            ->with('account:id,profile_name,phone');

        $this->applyDateFilters($query, $filters, 'created_at');

        if (!empty($filters['type'])) {
            $query->where('type', $filters['type']);
        }

        if (!empty($filters['direction'])) {
            $query->where('direction', $filters['direction']);
        }

        if (!empty($filters['search'])) {
            $search = $filters['search'];

            $query->where(function (Builder $builder) use ($search): void {
                $builder->where(
                    'transaction_id',
                    'like',
                    "%{$search}%"
                )->orWhere(
                    'reference_id',
                    'like',
                    "%{$search}%"
                )->orWhereHas(
                    'account',
                    function (Builder $accountQuery) use ($search): void {
                        $accountQuery->where(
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
            ->orderByDesc('created_at')
            ->orderByDesc('transaction_id')
            ->paginate($perPage);

        $items = $paginator->getCollection()
            ->map(function (CreditTransaction $transaction): array {
                return [
                    'transaction_id' => $transaction->transaction_id,
                    'account_id' => $transaction->account_id,
                    'profile_name' => $transaction->account?->profile_name,
                    'phone' => $transaction->account?->phone,
                    'type' => $transaction->type,
                    'direction' => $transaction->direction,
                    'amount' => (float) $transaction->amount,
                    'balance_before' => (float) $transaction->balance_before,
                    'balance_after' => (float) $transaction->balance_after,
                    'currency' => $transaction->currency,
                    'reference_type' => $transaction->reference_type,
                    'reference_id' => $transaction->reference_id,
                    'description' => $transaction->description,
                    'created_at' => $transaction->created_at?->toISOString(),
                ];
            })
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

    public function runnerCredits(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:150'],
            'negative_only' => ['nullable', 'boolean'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = CreditWallet::query()
            ->with('account:id,profile_name,phone,runner_status')
            ->whereHas('account', function (Builder $accountQuery): void {
                $accountQuery->where('role', 'USER')
                    ->where(
                        'runner_status',
                        Account::RUNNER_STATUS_APPROVED
                    );
            });

        if (!empty($filters['search'])) {
            $search = $filters['search'];

            $query->whereHas(
                'account',
                function (Builder $accountQuery) use ($search): void {
                    $accountQuery->where(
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
        }

        if (($filters['negative_only'] ?? false) === true
            || ($filters['negative_only'] ?? null) === '1') {
            $query->where('balance', '<', 0);
        }

        $perPage = (int) ($filters['per_page'] ?? 20);

        $paginator = $query
            ->orderBy('balance')
            ->orderBy('created_at')
            ->paginate($perPage);

        $items = $paginator->getCollection()
            ->map(function (CreditWallet $wallet): array {
                return [
                    'wallet_id' => $wallet->wallet_id,
                    'account_id' => $wallet->account_id,
                    'profile_name' => $wallet->account?->profile_name,
                    'phone' => $wallet->account?->phone,
                    'runner_status' => $wallet->account?->runner_status,
                    'balance' => (float) $wallet->balance,
                    'currency' => $wallet->currency,
                    'wallet_status' => $wallet->status,
                    'updated_at' => $wallet->updated_at?->toISOString(),
                ];
            })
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

    private function applyDateFilters(
        Builder $query,
        array $filters,
        string $column
    ): void {
        if (!empty($filters['date_from'])) {
            $query->whereDate(
                $column,
                '>=',
                $filters['date_from']
            );
        }

        if (!empty($filters['date_to'])) {
            $query->whereDate(
                $column,
                '<=',
                $filters['date_to']
            );
        }
    }
}
