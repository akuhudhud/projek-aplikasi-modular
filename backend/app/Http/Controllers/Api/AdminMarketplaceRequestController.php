<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MarketplaceRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminMarketplaceRequestController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:150'],
            'status' => [
                'nullable',
                'string',
                'in:OPEN,AWARDED,CANCELLED,EXPIRED',
            ],
            'task_class' => [
                'nullable',
                'string',
                'in:PICKUP_DELIVERY,NON_DELIVERY',
            ],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => [
                'nullable',
                'date_format:Y-m-d',
                'after_or_equal:date_from',
            ],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => [
                'nullable',
                'integer',
                'min:5',
                'max:100',
            ],
        ]);

        $query = MarketplaceRequest::query()
            ->with([
                'customer:id,profile_name,phone,email',
            ])
            ->withCount('quotations')
            ->withSum('quotations', 'amount');

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (!empty($filters['task_class'])) {
            $query->where('task_class', $filters['task_class']);
        }

        if (!empty($filters['date_from'])) {
            $query->whereDate(
                'created_at',
                '>=',
                $filters['date_from']
            );
        }

        if (!empty($filters['date_to'])) {
            $query->whereDate(
                'created_at',
                '<=',
                $filters['date_to']
            );
        }

        if (!empty($filters['search'])) {
            $term = trim($filters['search']);

            $query->where(function ($builder) use ($term): void {
                $builder
                    ->where('request_id', 'like', "%{$term}%")
                    ->orWhere('description', 'like', "%{$term}%")
                    ->orWhereHas(
                        'customer',
                        function ($customer) use ($term): void {
                            $customer->where(
                                'profile_name',
                                'like',
                                "%{$term}%"
                            );
                        }
                    );
            });
        }

        $requests = $query
            ->orderByDesc('created_at')
            ->orderBy('request_id')
            ->paginate(
                (int) ($filters['per_page'] ?? 15),
                ['*'],
                'page',
                (int) ($filters['page'] ?? 1)
            );

        return response()->json([
            'success' => true,
            'data' => [
                'requests' => $requests->getCollection()
                    ->map(
                        fn (MarketplaceRequest $item): array =>
                            $this->requestSummary($item)
                    )
                    ->values(),
                'pagination' => [
                    'current_page' => $requests->currentPage(),
                    'last_page' => $requests->lastPage(),
                    'per_page' => $requests->perPage(),
                    'total' => $requests->total(),
                    'from' => $requests->firstItem(),
                    'to' => $requests->lastItem(),
                ],
            ],
        ]);
    }

    public function show(string $requestId): JsonResponse
    {
        $marketplaceRequest = MarketplaceRequest::query()
            ->with([
                'customer:id,profile_name,phone,email,status',
                'targetRunner:id,profile_name,phone,email,status',
                'quotations' => function ($query): void {
                    $query
                        ->with([
                            'runner:id,profile_name,phone,email,status',
                        ])
                        ->orderBy('created_at');
                },
            ])
            ->withCount('quotations')
            ->withSum('quotations', 'amount')
            ->whereKey($requestId)
            ->first();

        if (!$marketplaceRequest) {
            return response()->json([
                'success' => false,
                'message' => 'Marketplace request not found.',
            ], 404);
        }

        $customer = $marketplaceRequest->customer;
        $targetRunner = $marketplaceRequest->targetRunner;

        return response()->json([
            'success' => true,
            'data' => [
                'request' => [
                    'request_id' => $marketplaceRequest->request_id,
                    'source_type' => $marketplaceRequest->source_type,
                    'task_class' => $marketplaceRequest->task_class,
                    'description' => $marketplaceRequest->description,
                    'status' => $marketplaceRequest->status,

                    'customer' => $customer ? [
                        'account_id' => $customer->id,
                        'profile_name' => $customer->profile_name,
                        'phone' => $customer->phone,
                        'email' => $customer->email,
                        'account_status' => $customer->status,
                    ] : null,

                    'target_runner' => $targetRunner ? [
                        'account_id' => $targetRunner->id,
                        'profile_name' => $targetRunner->profile_name,
                        'phone' => $targetRunner->phone,
                        'email' => $targetRunner->email,
                        'account_status' => $targetRunner->status,
                    ] : null,

                    'locations' => [
                        'pickup' =>
                            $marketplaceRequest->pickup_location_snapshot,
                        'delivery' =>
                            $marketplaceRequest->delivery_location_snapshot,
                        'task' =>
                            $marketplaceRequest->task_location_snapshot,
                    ],

                    'winning_quotation_id' =>
                        $marketplaceRequest->winning_quotation_id,

                    'quotation_summary' => [
                        'count' => $marketplaceRequest->quotations_count,
                        'total_amount' =>
                            $marketplaceRequest->getAttribute(
                                'quotations_sum_amount'
                            ),
                    ],

                    'quotations' => $marketplaceRequest->quotations
                        ->map(function ($quotation): array {
                            $runner = $quotation->runner;

                            return [
                                'quotation_id' => $quotation->quotation_id,
                                'amount' => $quotation->amount,
                                'currency' => $quotation->currency,
                                'message' => $quotation->message,
                                'status' => $quotation->status,
                                'expires_at' => $quotation->expires_at,
                                'accepted_at' => $quotation->accepted_at,
                                'withdrawn_at' => $quotation->withdrawn_at,
                                'created_at' => $quotation->created_at,

                                'runner' => $runner ? [
                                    'account_id' => $runner->id,
                                    'profile_name' => $runner->profile_name,
                                    'phone' => $runner->phone,
                                    'email' => $runner->email,
                                    'account_status' => $runner->status,
                                ] : null,
                            ];
                        })
                        ->values(),

                    'expires_at' => $marketplaceRequest->expires_at,
                    'awarded_at' => $marketplaceRequest->awarded_at,
                    'cancelled_at' => $marketplaceRequest->cancelled_at,
                    'created_at' => $marketplaceRequest->created_at,
                    'updated_at' => $marketplaceRequest->updated_at,
                ],
            ],
        ]);
    }

    private function requestSummary(
        MarketplaceRequest $item
    ): array {
        $customer = $item->customer;

        return [
            'request_id' => $item->request_id,
            'task_class' => $item->task_class,
            'description' => $item->description,
            'status' => $item->status,

            'customer' => $customer ? [
                'account_id' => $customer->id,
                'profile_name' => $customer->profile_name,
                'phone' => $customer->phone,
            ] : null,

            'quotation_count' => $item->quotations_count,
            'quotation_total_amount' =>
                $item->getAttribute('quotations_sum_amount'),

            'expires_at' => $item->expires_at,
            'created_at' => $item->created_at,
            'updated_at' => $item->updated_at,
        ];
    }
}
