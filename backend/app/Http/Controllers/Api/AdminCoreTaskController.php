<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\CoreTask;
use App\Models\MarketplaceRequest;
use App\Models\RunnerTaskRating;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminCoreTaskController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:191'],
            'status' => [
                'nullable',
                Rule::in([
                    CoreTask::STATUS_OPEN,
                    CoreTask::STATUS_ASSIGNED,
                    CoreTask::STATUS_IN_PROGRESS,
                    CoreTask::STATUS_COMPLETED,
                    CoreTask::STATUS_CANCELLED,
                ]),
            ],
            'task_type' => ['nullable', 'string', 'max:100'],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => [
                'nullable',
                'date_format:Y-m-d',
                'after_or_equal:date_from',
            ],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = CoreTask::query()
            ->where('module_key', 'Marketplace')
            ->where('source_type', 'marketplace_request')
            ->leftJoin(
                'accounts as creator_accounts',
                'creator_accounts.id',
                '=',
                'core_tasks.created_by_account_id'
            )
            ->leftJoin(
                'accounts as runner_accounts',
                'runner_accounts.id',
                '=',
                'core_tasks.assigned_account_id'
            )
            ->select([
                'core_tasks.task_id',
                'core_tasks.module_key',
                'core_tasks.task_type',
                'core_tasks.source_type',
                'core_tasks.source_id',
                'core_tasks.created_by_account_id',
                'core_tasks.assigned_account_id',
                'core_tasks.generic_status',
                'core_tasks.assigned_at',
                'core_tasks.started_at',
                'core_tasks.arrived_at',
                'core_tasks.completed_at',
                'core_tasks.cancelled_at',
                'core_tasks.created_at',
                'core_tasks.updated_at',
                'creator_accounts.profile_name as creator_profile_name',
                'runner_accounts.profile_name as runner_profile_name',
            ])
            ->selectSub(
                RunnerTaskRating::query()
                    ->selectRaw('COUNT(*)')
                    ->whereColumn(
                        'runner_task_ratings.task_id',
                        'core_tasks.task_id'
                    ),
                'rating_count'
            );

        if (!empty($validated['search'])) {
            $search = trim($validated['search']);

            $query->where(function ($builder) use ($search) {
                $builder
                    ->where('core_tasks.task_id', 'like', "%{$search}%")
                    ->orWhere('core_tasks.source_id', 'like', "%{$search}%");
            });
        }

        if (!empty($validated['status'])) {
            $query->where(
                'core_tasks.generic_status',
                $validated['status']
            );
        }

        if (!empty($validated['task_type'])) {
            $query->where(
                'core_tasks.task_type',
                $validated['task_type']
            );
        }

        if (!empty($validated['date_from'])) {
            $query->whereDate(
                'core_tasks.created_at',
                '>=',
                $validated['date_from']
            );
        }

        if (!empty($validated['date_to'])) {
            $query->whereDate(
                'core_tasks.created_at',
                '<=',
                $validated['date_to']
            );
        }

        $tasks = $query
            ->orderByDesc('core_tasks.created_at')
            ->orderBy('core_tasks.task_id')
            ->paginate(
                $validated['per_page'] ?? 25,
                ['*'],
                'page',
                $validated['page'] ?? 1
            );

        return response()->json([
            'success' => true,
            'data' => [
                'tasks' => collect($tasks->items())
                    ->map(fn ($task) => [
                        'task_id' => $task->task_id,
                        'module_key' => $task->module_key,
                        'task_type' => $task->task_type,
                        'source_type' => $task->source_type,
                        'source_id' => $task->source_id,
                        'status' => $task->generic_status,
                        'creator' => $this->personSummary(
                            $task->created_by_account_id,
                            $task->getAttribute('creator_profile_name')
                        ),
                        'runner' => $this->personSummary(
                            $task->assigned_account_id,
                            $task->getAttribute('runner_profile_name')
                        ),
                        'rating_count' => (int) $task->getAttribute('rating_count'),
                        'assigned_at' => $task->assigned_at,
                        'started_at' => $task->started_at,
                        'arrived_at' => $task->arrived_at,
                        'completed_at' => $task->completed_at,
                        'cancelled_at' => $task->cancelled_at,
                        'created_at' => $task->created_at,
                        'updated_at' => $task->updated_at,
                    ])
                    ->values(),
                'pagination' => [
                    'current_page' => $tasks->currentPage(),
                    'last_page' => $tasks->lastPage(),
                    'per_page' => $tasks->perPage(),
                    'total' => $tasks->total(),
                    'from' => $tasks->firstItem(),
                    'to' => $tasks->lastItem(),
                ],
            ],
        ]);
    }

    public function show(string $taskId): JsonResponse
    {
        $task = CoreTask::query()
            ->where('module_key', 'Marketplace')
            ->where('source_type', 'marketplace_request')
            ->where('task_id', $taskId)
            ->firstOrFail();

        $creator = $task->created_by_account_id
            ? Account::query()
                ->select(['id', 'profile_name'])
                ->find($task->created_by_account_id)
            : null;

        $runner = $task->assigned_account_id
            ? Account::query()
                ->select(['id', 'profile_name'])
                ->find($task->assigned_account_id)
            : null;

        $marketplaceRequest = MarketplaceRequest::query()
            ->where('request_id', $task->source_id)
            ->first();

        $rating = RunnerTaskRating::query()
            ->where('task_id', $task->task_id)
            ->first();

        return response()->json([
            'success' => true,
            'data' => [
                'task' => [
                    'task_id' => $task->task_id,
                    'module_key' => $task->module_key,
                    'task_type' => $task->task_type,
                    'source_type' => $task->source_type,
                    'source_id' => $task->source_id,
                    'status' => $task->generic_status,
                    'creator' => $this->personSummary(
                        $creator?->id,
                        $creator?->profile_name
                    ),
                    'runner' => $this->personSummary(
                        $runner?->id,
                        $runner?->profile_name
                    ),
                    'assigned_at' => $task->assigned_at,
                    'started_at' => $task->started_at,
                    'arrived_at' => $task->arrived_at,
                    'arrival_latitude' => $task->arrival_latitude,
                    'arrival_longitude' => $task->arrival_longitude,
                    'completed_at' => $task->completed_at,
                    'cancelled_at' => $task->cancelled_at,
                    'created_at' => $task->created_at,
                    'updated_at' => $task->updated_at,
                ],
                'marketplace_request' => $marketplaceRequest ? [
                    'request_id' => $marketplaceRequest->request_id,
                    'description' => $marketplaceRequest->description,
                    'task_class' => $marketplaceRequest->task_class,
                    'status' => $marketplaceRequest->status,
                    'created_at' => $marketplaceRequest->created_at,
                ] : null,
                'rating' => $rating ? [
                    'rating_id' => $rating->rating_id,
                    'rating' => $rating->rating,
                    'review' => $rating->review,
                    'created_at' => $rating->created_at,
                ] : null,
            ],
        ]);
    }

    private function personSummary(
        ?string $accountId,
        ?string $profileName
    ): ?array {
        if (!$accountId) {
            return null;
        }

        return [
            'account_id' => $accountId,
            'profile_name' => $profileName,
        ];
    }
}
