<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\CustomDelivery;
use App\Services\AdminPermissionService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminDashboardController extends Controller
{
    public function index(
        Request $request,
        AdminPermissionService $permissionService
    ): JsonResponse {
        $admin = $request->attributes->get('account');

        if (
            !$admin instanceof Account ||
            !in_array(
                $admin->role,
                ['ROOT_SUPER_ADMIN', 'SUPER_ADMIN'],
                true
            )
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Akses dashboard pentadbir tidak dibenarkan.',
            ], 403);
        }

        $canViewApplications = $permissionService->allows(
            $admin,
            'runner_applications.view'
        );

        $runnerStatuses = [
            Account::RUNNER_STATUS_PENDING,
            Account::RUNNER_STATUS_APPROVED,
            Account::RUNNER_STATUS_REJECTED,
            Account::RUNNER_STATUS_SUSPENDED,
        ];

        $users = Account::query()
            ->where('role', 'USER');

        $runners = Account::query()
            ->where('role', 'USER')
            ->whereIn('runner_status', $runnerStatuses);

        $runnerStatusCounts = [];

        foreach ($runnerStatuses as $status) {
            $runnerStatusCounts[$status] = (clone $runners)
                ->where('runner_status', $status)
                ->count();
        }

        $deliveryStatuses = [
            CustomDelivery::STATUS_OPEN,
            CustomDelivery::STATUS_AWARDED,
            CustomDelivery::STATUS_ASSIGNED,
            CustomDelivery::STATUS_TO_PICKUP,
            CustomDelivery::STATUS_ARRIVED_PICKUP,
            CustomDelivery::STATUS_TO_DROP,
            CustomDelivery::STATUS_ARRIVED_DROP,
            CustomDelivery::STATUS_COMPLETED,
            CustomDelivery::STATUS_CANCELLED,
            CustomDelivery::STATUS_EXPIRED,
        ];

        $deliveryStatusCounts = [];

        foreach ($deliveryStatuses as $status) {
            $deliveryStatusCounts[$status] = CustomDelivery::query()
                ->where('status', $status)
                ->count();
        }

        $today = Carbon::today();
        $rangeStart = $today->copy()->subDays(6);
        $rangeEnd = $today->copy()->addDay();

        $createdTotals = CustomDelivery::query()
            ->where('created_at', '>=', $rangeStart)
            ->where('created_at', '<', $rangeEnd)
            ->selectRaw(
                'DATE(created_at) as activity_date, COUNT(*) as total'
            )
            ->groupByRaw('DATE(created_at)')
            ->pluck('total', 'activity_date')
            ->all();

        $completedTotals = CustomDelivery::query()
            ->whereNotNull('completed_at')
            ->where('completed_at', '>=', $rangeStart)
            ->where('completed_at', '<', $rangeEnd)
            ->selectRaw(
                'DATE(completed_at) as activity_date, COUNT(*) as total'
            )
            ->groupByRaw('DATE(completed_at)')
            ->pluck('total', 'activity_date')
            ->all();

        $dailyActivity = [];

        for ($day = 0; $day < 7; $day++) {
            $date = $rangeStart->copy()
                ->addDays($day)
                ->toDateString();

            $dailyActivity[] = [
                'date' => $date,
                'created' => (int) ($createdTotals[$date] ?? 0),
                'completed' => (int) ($completedTotals[$date] ?? 0),
            ];
        }

        $recentApplications = [];

        if ($canViewApplications) {
            $recentApplications = Account::query()
                ->where('role', 'USER')
                ->where(
                    'runner_status',
                    Account::RUNNER_STATUS_PENDING
                )
                ->orderByDesc('updated_at')
                ->limit(5)
                ->get([
                    'id',
                    'profile_name',
                    'phone',
                    'email',
                    'created_at',
                    'updated_at',
                ])
                ->all();
        }

        return response()->json([
            'success' => true,
            'data' => [
                'generated_at' => now()->toISOString(),

                'accounts' => [
                    'total_users' => (clone $users)->count(),
                    'active_users' => (clone $users)
                        ->where('status', 'ACTIVE')
                        ->count(),
                    'suspended_users' => (clone $users)
                        ->where('status', 'SUSPENDED')
                        ->count(),
                ],

                'runners' => [
                    'total' => (clone $runners)->count(),
                    'statuses' => $runnerStatusCounts,
                ],

                'runner_applications' => [
                    'pending' => $runnerStatusCounts[
                        Account::RUNNER_STATUS_PENDING
                    ],
                    'can_view_recent' => $canViewApplications,
                    'recent' => $recentApplications,
                ],

                'tasks' => [
                    'total' => array_sum($deliveryStatusCounts),
                    'statuses' => $deliveryStatusCounts,
                    'daily_activity' => $dailyActivity,
                ],
            ],
        ]);
    }
}
