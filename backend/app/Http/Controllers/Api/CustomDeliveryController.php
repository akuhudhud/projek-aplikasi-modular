<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Services\CustomDeliveryService;
use DomainException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class CustomDeliveryController extends Controller
{
    public function __construct(
        private readonly CustomDeliveryService $customDeliveryService
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $account = $this->account($request);

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        $validated = $request->validate([
            'view' => [
                'sometimes',
                'string',
                'in:mine,available,assigned,history',
            ],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $view = $validated['view'] ?? 'mine';
        $perPage = (int) ($validated['per_page'] ?? 25);

        try {
            $deliveries = match ($view) {
                'available' => $this->customDeliveryService
                    ->availableForRunner($account, $perPage),
                'assigned' => $this->customDeliveryService
                    ->forRunner($account, $perPage),
                'history' => $this->customDeliveryService
                    ->historyForRunner($account, $perPage),
                default => $this->customDeliveryService
                    ->forCustomer($account, $perPage),
            };

            $items = $deliveries->getCollection()
                ->map(function (Model $item) use ($account): ?array {
                    if (!$item instanceof CustomDelivery) {
                        return null;
                    }

                    return $this->deliveryPayload($item, $account);
                })
                ->filter()
                ->values();

            $summary = match ($view) {
                'mine' => [
                    'active_total' => $this->customDeliveryService
                        ->activeCountForCustomer($account),
                ],
                'assigned' => [
                    'active_total' => $deliveries->total(),
                ],
                'history' => [
                    'completed_total' => $this->customDeliveryService
                        ->completedCountForRunner($account),
                ],
                default => null,
            };

            return response()->json([
                'success' => true,
                'data' => [
                    'custom_deliveries' => $items,
                    'pagination' => [
                        'current_page' => $deliveries->currentPage(),
                        'per_page' => $deliveries->perPage(),
                        'total' => $deliveries->total(),
                        'last_page' => $deliveries->lastPage(),
                    ],
                    'summary' => $summary,
                ],
            ]);
        } catch (DomainException $exception) {
            return $this->error($exception->getMessage(), 422);
        } catch (Throwable $exception) {
            report($exception);

            return $this->error(
                'Unable to retrieve Custom Delivery records.',
                500
            );
        }
    }

    public function store(Request $request): JsonResponse
    {
        $account = $this->account($request);

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        $validated = $request->validate([
            'description' => ['required', 'string', 'max:10000'],

            'pickup_location_snapshot' => ['required', 'array'],
            'pickup_location_snapshot.address' => [
                'required', 'string', 'max:2000',
            ],
            'pickup_location_snapshot.latitude' => [
                'required', 'numeric', 'between:-90,90',
            ],
            'pickup_location_snapshot.longitude' => [
                'required', 'numeric', 'between:-180,180',
            ],
            'pickup_location_snapshot.contact_name' => [
                'sometimes', 'nullable', 'string', 'max:150',
            ],
            'pickup_location_snapshot.phone' => [
                'sometimes', 'nullable', 'string', 'max:30',
            ],

            'delivery_location_snapshot' => ['required', 'array'],
            'delivery_location_snapshot.address' => [
                'required', 'string', 'max:2000',
            ],
            'delivery_location_snapshot.latitude' => [
                'required', 'numeric', 'between:-90,90',
            ],
            'delivery_location_snapshot.longitude' => [
                'required', 'numeric', 'between:-180,180',
            ],
            'delivery_location_snapshot.contact_name' => [
                'sometimes', 'nullable', 'string', 'max:150',
            ],
            'delivery_location_snapshot.phone' => [
                'sometimes', 'nullable', 'string', 'max:30',
            ],

            'target_runner_slug' => [
                'sometimes', 'nullable', 'string', 'max:100',
            ],
            'expires_at' => ['sometimes', 'nullable', 'date'],
        ]);

        try {
            $delivery = $this->customDeliveryService->create(
                $account,
                $validated
            );

            return response()->json([
                'success' => true,
                'message' => 'Custom Delivery created successfully.',
                'data' => [
                    'custom_delivery' => $this->deliveryPayload(
                        $delivery,
                        $account
                    ),
                ],
            ], 201);
        } catch (DomainException $exception) {
            return $this->error($exception->getMessage(), 422);
        } catch (Throwable $exception) {
            report($exception);

            return $this->error(
                'Unable to create Custom Delivery.',
                500
            );
        }
    }

    public function show(
        Request $request,
        string $customDeliveryId
    ): JsonResponse {
        $account = $this->account($request);

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        try {
            try {
                $delivery = $this->customDeliveryService
                    ->findForParticipant($account, $customDeliveryId);
            } catch (ModelNotFoundException) {
                $delivery = $this->customDeliveryService
                    ->findAvailableForRunner($account, $customDeliveryId);
            }

            if ($delivery->customer_account_id === $account->id) {
                $delivery->load('rating');
            }

            $quotations = $delivery->quotations
                ->map(fn (CustomDeliveryQuotation $quotation): array => [
                    'quotation_id' => $quotation->quotation_id,
                    'amount' => $quotation->amount,
                    'currency' => $quotation->currency,
                    'message' => $quotation->message,
                    'status' => $quotation->status,
                    'expires_at' => $quotation->expires_at,
                    'accepted_at' => $quotation->accepted_at,
                    'withdrawn_at' => $quotation->withdrawn_at,
                    'created_at' => $quotation->created_at,
                    'runner_profile' => $quotation->runner
                        ? [
                            'profile_name' => $quotation->runner->profile_name,
                        ]
                        : null,
                ])
                ->values();

            return response()->json([
                'success' => true,
                'data' => [
                    'custom_delivery' => $this->deliveryPayload(
                        $delivery,
                        $account
                    ),
                    'quotations' => $quotations,
                ],
            ]);
        } catch (ModelNotFoundException) {
            return $this->error('Custom Delivery not found.', 404);
        } catch (DomainException $exception) {
            return $this->error($exception->getMessage(), 422);
        } catch (Throwable $exception) {
            report($exception);

            return $this->error(
                'Unable to retrieve Custom Delivery.',
                500
            );
        }
    }

    public function submitQuotation(
        Request $request,
        string $customDeliveryId
    ): JsonResponse {
        $account = $this->account($request);

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        $validated = $request->validate([
            'amount' => [
                'required',
                'string',
                'regex:/^\d{1,10}(?:\.\d{1,2})?$/',
            ],
            'message' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ]);

        try {
            $quotation = $this->customDeliveryService->submitQuotation(
                $account,
                $customDeliveryId,
                $validated['amount'],
                $validated['message'] ?? null
            );

            return response()->json([
                'success' => true,
                'message' => 'Quotation submitted successfully.',
                'data' => [
                    'quotation' => $this->quotationPayload($quotation),
                ],
            ], 201);
        } catch (ModelNotFoundException) {
            return $this->error('Custom Delivery not found.', 404);
        } catch (DomainException $exception) {
            return $this->error($exception->getMessage(), 422);
        } catch (Throwable $exception) {
            report($exception);

            return $this->error('Unable to submit quotation.', 500);
        }
    }

    public function withdrawQuotation(
        Request $request,
        string $customDeliveryId,
        string $quotationId
    ): JsonResponse {
        $account = $this->account($request);

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        try {
            $quotation = $this->customDeliveryService->withdrawQuotation(
                $account,
                $customDeliveryId,
                $quotationId
            );

            return response()->json([
                'success' => true,
                'message' => 'Quotation withdrawn successfully.',
                'data' => [
                    'quotation' => $this->quotationPayload($quotation),
                ],
            ]);
        } catch (ModelNotFoundException) {
            return $this->error(
                'Custom Delivery or quotation not found.',
                404
            );
        } catch (DomainException $exception) {
            return $this->error($exception->getMessage(), 422);
        } catch (Throwable $exception) {
            report($exception);

            return $this->error('Unable to withdraw quotation.', 500);
        }
    }

    public function previewQuotation(
        Request $request,
        string $customDeliveryId,
        string $quotationId
    ): JsonResponse {
        $account = $this->account($request);

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        try {
            $delivery = $this->customDeliveryService->findForParticipant(
                $account,
                $customDeliveryId
            );

            if ($delivery->customer_account_id !== $account->id) {
                return $this->error(
                    'Only the customer may preview this quotation.',
                    403
                );
            }

            $preview = $this->customDeliveryService->previewQuotation(
                $customDeliveryId,
                $quotationId
            );

            return response()->json([
                'success' => true,
                'data' => [
                    'price_breakdown' => $preview,
                ],
            ]);
        } catch (ModelNotFoundException) {
            return $this->error(
                'Custom Delivery or quotation not found.',
                404
            );
        } catch (DomainException $exception) {
            return $this->error($exception->getMessage(), 422);
        } catch (Throwable $exception) {
            report($exception);

            return $this->error('Unable to preview quotation.', 500);
        }
    }

    public function awardQuotation(
        Request $request,
        string $customDeliveryId,
        string $quotationId
    ): JsonResponse {
        $account = $this->account($request);

        if (!$account) {
            return $this->error('Unauthorized.', 401);
        }

        $validated = $request->validate([
            'confirmed_fee_rate' => [
                'required',
                'string',
                'regex:/^\d{1,3}(?:\.\d{1,4})?$/',
            ],
        ]);

        try {
            $delivery = $this->customDeliveryService->awardQuotation(
                $account,
                $customDeliveryId,
                $quotationId,
                $validated['confirmed_fee_rate']
            );

            return response()->json([
                'success' => true,
                'message' => 'Quotation awarded successfully.',
                'data' => [
                    'custom_delivery' => $this->deliveryPayload(
                        $delivery,
                        $account
                    ),
                ],
            ]);
        } catch (ModelNotFoundException) {
            return $this->error(
                'Custom Delivery or quotation not found.',
                404
            );
        } catch (DomainException $exception) {
            return $this->error($exception->getMessage(), 422);
        } catch (Throwable $exception) {
            report($exception);

            return $this->error('Unable to award quotation.', 500);
        }
    }

    private function account(Request $request): ?Account
    {
        $account = $request->attributes->get('account');

        return $account instanceof Account ? $account : null;
    }

    private function deliveryPayload(
        CustomDelivery $delivery,
        Account $viewer
    ): array {
        $isCustomer = $delivery->customer_account_id === $viewer->id;
        $isAssignedRunner =
            $delivery->assigned_runner_account_id === $viewer->id;

        $canViewContactDetails = $isCustomer || $isAssignedRunner;

        $pickupSnapshot = json_decode(
            (string) $delivery->getRawOriginal('pickup_location_snapshot'),
            true
        );

        $deliverySnapshot = json_decode(
            (string) $delivery->getRawOriginal('delivery_location_snapshot'),
            true
        );

        if (!is_array($pickupSnapshot)) {
            $pickupSnapshot = [];
        }

        if (!is_array($deliverySnapshot)) {
            $deliverySnapshot = [];
        }

        if (!$canViewContactDetails) {
            unset(
                $pickupSnapshot['contact_name'],
                $pickupSnapshot['phone'],
                $deliverySnapshot['contact_name'],
                $deliverySnapshot['phone']
            );
        }

        return [
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'customer_account_id' => $delivery->customer_account_id,
            'target_runner_account_id' => $delivery->target_runner_account_id,
            'assigned_runner_account_id' =>
                $delivery->assigned_runner_account_id,
            'source_type' => $delivery->source_type,
            'task_class' => $delivery->task_class,
            'description' => $delivery->description,
            'pickup_location_snapshot' => $pickupSnapshot,
            'delivery_location_snapshot' => $deliverySnapshot,
            'status' => $delivery->status,
            'winning_quotation_id' => $delivery->winning_quotation_id,
            'expires_at' => $delivery->expires_at,
            'awarded_at' => $delivery->awarded_at,
            'assigned_at' => $delivery->assigned_at,
            'started_at' => $delivery->started_at,
            'pickup_arrived_at' => $delivery->pickup_arrived_at,
            'pickup_latitude' => $delivery->pickup_latitude,
            'pickup_longitude' => $delivery->pickup_longitude,
            'picked_up_at' => $delivery->picked_up_at,
            'drop_arrived_at' => $delivery->drop_arrived_at,
            'drop_latitude' => $delivery->drop_latitude,
            'drop_longitude' => $delivery->drop_longitude,
            'completed_at' => $delivery->completed_at,
            'has_completion_proof' =>
                !empty($delivery->completion_proof_path),
            'platform_fee_rate' => $delivery->platform_fee_rate,
            'platform_fee_amount' => $delivery->platform_fee_amount,
            'customer_total' => $delivery->customer_total,
            'created_at' => $delivery->created_at,
            'updated_at' => $delivery->updated_at,
            'rating' => $isCustomer
                && $delivery->relationLoaded('rating')
                && $delivery->rating
                    ? [
                        'rating' => (int) $delivery->rating->rating,
                        'review' => $delivery->rating->review,
                    ]
                    : null,
            'quotations_count' => $delivery->quotations_count,
        ];
    }

    private function quotationPayload(
        CustomDeliveryQuotation $quotation
    ): array {
        return $quotation->only([
            'quotation_id',
            'custom_delivery_id',
            'amount',
            'currency',
            'message',
            'status',
            'expires_at',
            'accepted_at',
            'withdrawn_at',
            'created_at',
            'updated_at',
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
