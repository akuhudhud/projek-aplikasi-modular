<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CustomDelivery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminCustomDeliveryController extends Controller
{
    private const STATUSES = [
        'OPEN',
        'AWARDED',
        'ASSIGNED',
        'TO_PICKUP',
        'ARRIVED_PICKUP',
        'TO_DROP',
        'ARRIVED_DROP',
        'COMPLETED',
        'CANCELLED',
        'EXPIRED',
    ];

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:191'],
            'status' => [
                'nullable',
                'string',
                'in:'.implode(',', self::STATUSES),
            ],
            'fee_debit_status' => [
                'nullable',
                'string',
                'in:NOT_DUE,PENDING,DEBITED',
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
                'min:1',
                'max:100',
            ],
        ]);

        $query = CustomDelivery::query()
            ->with([
                'customer:id,profile_name,phone,email',
                'assignedRunner:id,profile_name,phone,email',
            ])
            ->withCount('quotations');

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (!empty($filters['fee_debit_status'])) {
            $query->where(
                'fee_debit_status',
                $filters['fee_debit_status']
            );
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
                    ->where(
                        'custom_delivery_id',
                        'like',
                        "%{$term}%"
                    )
                    ->orWhere(
                        'description',
                        'like',
                        "%{$term}%"
                    )
                    ->orWhereHas(
                        'customer',
                        function ($customer) use ($term): void {
                            $customer->where(
                                'profile_name',
                                'like',
                                "%{$term}%"
                            );
                        }
                    )
                    ->orWhereHas(
                        'assignedRunner',
                        function ($runner) use ($term): void {
                            $runner->where(
                                'profile_name',
                                'like',
                                "%{$term}%"
                            );
                        }
                    );
            });
        }

        $deliveries = $query
            ->orderByDesc('created_at')
            ->orderBy('custom_delivery_id')
            ->paginate(
                (int) ($filters['per_page'] ?? 25),
                ['*'],
                'page',
                (int) ($filters['page'] ?? 1)
            );

        return response()->json([
            'success' => true,
            'data' => [
                'custom_deliveries' => $deliveries
                    ->getCollection()
                    ->map(
                        fn (CustomDelivery $delivery): array =>
                            $this->deliverySummary($delivery)
                    )
                    ->values(),
                'pagination' => [
                    'current_page' => $deliveries->currentPage(),
                    'last_page' => $deliveries->lastPage(),
                    'per_page' => $deliveries->perPage(),
                    'total' => $deliveries->total(),
                    'from' => $deliveries->firstItem(),
                    'to' => $deliveries->lastItem(),
                ],
            ],
        ]);
    }

    public function show(string $customDeliveryId): JsonResponse
    {
        $delivery = CustomDelivery::query()
            ->with([
                'customer:id,profile_name,phone,email,status',
                'targetRunner:id,profile_name,phone,email,status',
                'assignedRunner:id,profile_name,phone,email,status',
                'quotations' => function ($query): void {
                    $query
                        ->with([
                            'runner:id,profile_name,phone,email,status',
                        ])
                        ->orderBy('created_at');
                },
            ])
            ->withCount('quotations')
            ->whereKey($customDeliveryId)
            ->first();

        if (!$delivery) {
            return response()->json([
                'success' => false,
                'message' => 'Custom Delivery not found.',
            ], 404);
        }

        $customer = $delivery->customer;
        $targetRunner = $delivery->targetRunner;
        $assignedRunner = $delivery->assignedRunner;

        return response()->json([
            'success' => true,
            'data' => [
                'custom_delivery' => [
                    'custom_delivery_id' =>
                        $delivery->custom_delivery_id,

                    'source_type' => $delivery->source_type,
                    'task_class' => $delivery->task_class,
                    'description' => $delivery->description,
                    'status' => $delivery->status,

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

                    'assigned_runner' => $assignedRunner ? [
                        'account_id' => $assignedRunner->id,
                        'profile_name' => $assignedRunner->profile_name,
                        'phone' => $assignedRunner->phone,
                        'email' => $assignedRunner->email,
                        'account_status' => $assignedRunner->status,
                    ] : null,

                    'locations' => [
                        'pickup' =>
                            $delivery->pickup_location_snapshot,
                        'delivery' =>
                            $delivery->delivery_location_snapshot,
                    ],

                    'winning_quotation_id' =>
                        $delivery->winning_quotation_id,

                    'quotations_count' =>
                        $delivery->quotations_count,

                    'quotations' => $delivery->quotations
                        ->map(function ($quotation): array {
                            $runner = $quotation->runner;

                            return [
                                'quotation_id' =>
                                    $quotation->quotation_id,

                                'amount' => $quotation->amount,
                                'currency' => $quotation->currency,
                                'message' => $quotation->message,
                                'status' => $quotation->status,

                                'runner' => $runner ? [
                                    'account_id' => $runner->id,
                                    'profile_name' => $runner->profile_name,
                                    'phone' => $runner->phone,
                                    'email' => $runner->email,
                                    'account_status' => $runner->status,
                                ] : null,

                                'expires_at' => $quotation->expires_at,
                                'accepted_at' => $quotation->accepted_at,
                                'withdrawn_at' => $quotation->withdrawn_at,
                                'created_at' => $quotation->created_at,
                            ];
                        })
                        ->values(),

                    'expires_at' => $delivery->expires_at,
                    'awarded_at' => $delivery->awarded_at,
                    'assigned_at' => $delivery->assigned_at,
                    'started_at' => $delivery->started_at,

                    'pickup_arrived_at' =>
                        $delivery->pickup_arrived_at,

                    'picked_up_at' => $delivery->picked_up_at,

                    'drop_arrived_at' =>
                        $delivery->drop_arrived_at,

                    'completed_at' => $delivery->completed_at,
                    'cancelled_at' => $delivery->cancelled_at,

                    'has_completion_proof' =>
                        !empty($delivery->completion_proof_path),

                    'platform_fee' => [
                        'rate' => $delivery->platform_fee_rate,
                        'amount' => $delivery->platform_fee_amount,
                        'debit_status' => $delivery->fee_debit_status,
                        'debited_at' => $delivery->fee_debited_at,
                    ],

                    'customer_total' => $delivery->customer_total,

                    'created_at' => $delivery->created_at,
                    'updated_at' => $delivery->updated_at,
                ],
            ],
        ]);
    }

    private function deliverySummary(
        CustomDelivery $delivery
    ): array {
        $customer = $delivery->customer;
        $runner = $delivery->assignedRunner;

        return [
            'custom_delivery_id' =>
                $delivery->custom_delivery_id,

            'description' => $delivery->description,
            'status' => $delivery->status,

            'customer' => $customer ? [
                'account_id' => $customer->id,
                'profile_name' => $customer->profile_name,
                'phone' => $customer->phone,
            ] : null,

            'runner' => $runner ? [
                'account_id' => $runner->id,
                'profile_name' => $runner->profile_name,
                'phone' => $runner->phone,
            ] : null,

            'quotations_count' => $delivery->quotations_count,

            'customer_total' => $delivery->customer_total,

            'platform_fee_amount' =>
                $delivery->platform_fee_amount,

            'fee_debit_status' => $delivery->fee_debit_status,

            'expires_at' => $delivery->expires_at,
            'awarded_at' => $delivery->awarded_at,
            'completed_at' => $delivery->completed_at,
            'cancelled_at' => $delivery->cancelled_at,

            'created_at' => $delivery->created_at,
            'updated_at' => $delivery->updated_at,
        ];
    }
}
