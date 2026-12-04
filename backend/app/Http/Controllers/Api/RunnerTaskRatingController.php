<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\RunnerTaskRating;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use DomainException;

class RunnerTaskRatingController extends Controller
{
    public function storeOrUpdate(
        Request $request,
        string $customDeliveryId
    ): JsonResponse {
        $account = $request->attributes->get('account');

        if (!$account instanceof Account) {
            return $this->error('Unauthorized.', 401);
        }

        $validated = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'review' => ['sometimes', 'nullable', 'string', 'max:5000'],
        ]);

        $requireExisting = $request->isMethod('PATCH');

        try {
            [$rating, $created] = DB::transaction(
                function () use (
                    $account,
                    $customDeliveryId,
                    $validated,
                    $requireExisting
                ): array {
                    $delivery = CustomDelivery::query()
                        ->where(
                            'custom_delivery_id',
                            $customDeliveryId
                        )
                        ->lockForUpdate()
                        ->first();

                    if (!$delivery) {
                        throw (new ModelNotFoundException())
                            ->setModel(
                                CustomDelivery::class,
                                [$customDeliveryId]
                            );
                    }

                    if (
                        $delivery->customer_account_id !== $account->id
                    ) {
                        throw new AuthorizationException(
                            'Only the customer who created this delivery can rate it.'
                        );
                    }

                    if (
                        $delivery->status !== CustomDelivery::STATUS_COMPLETED
                        || !$delivery->assigned_runner_account_id
                    ) {
                        throw new DomainException(
                            'Only completed Custom Deliveries can be rated.'
                        );
                    }

                    if (
                        $delivery->customer_account_id
                        === $delivery->assigned_runner_account_id
                    ) {
                        throw new AuthorizationException(
                            'A runner cannot rate their own delivery.'
                        );
                    }

                    $existing = RunnerTaskRating::query()
                        ->where(
                            'custom_delivery_id',
                            $delivery->custom_delivery_id
                        )
                        ->lockForUpdate()
                        ->first();

                    if ($existing !== null) {
                        if (
                            $existing->customer_account_id !== $account->id
                            || $existing->runner_account_id
                                !== $delivery->assigned_runner_account_id
                        ) {
                            throw new DomainException(
                                'The existing rating does not match the delivery records.'
                            );
                        }

                        $existing->rating = (int) $validated['rating'];

                        if (array_key_exists('review', $validated)) {
                            $existing->review =
                                $validated['review'] === null
                                    ? null
                                    : trim($validated['review']);
                        }

                        $existing->save();

                        return [$existing->refresh(), false];
                    }

                    if ($requireExisting) {
                        throw (new ModelNotFoundException())
                            ->setModel(
                                RunnerTaskRating::class,
                                [$delivery->custom_delivery_id]
                            );
                    }

                    $rating = RunnerTaskRating::query()->create([
                        'rating_id' => (string) Str::uuid(),
                        'custom_delivery_id' =>
                            $delivery->custom_delivery_id,
                        'customer_account_id' => $account->id,
                        'runner_account_id' =>
                            $delivery->assigned_runner_account_id,
                        'rating' => (int) $validated['rating'],
                        'review' => array_key_exists(
                            'review',
                            $validated
                        ) && $validated['review'] !== null
                            ? trim($validated['review'])
                            : null,
                    ]);

                    return [$rating, true];
                },
                3
            );
        } catch (ModelNotFoundException $exception) {
            if ($exception->getModel() === RunnerTaskRating::class) {
                return $this->error(
                    'No rating exists for this delivery to update.',
                    404
                );
            }

            return $this->error('Custom Delivery not found.', 404);
        } catch (AuthorizationException $exception) {
            return $this->error($exception->getMessage(), 403);
        } catch (DomainException $exception) {
            return $this->error($exception->getMessage(), 422);
        } catch (QueryException) {
            $existing = RunnerTaskRating::query()
                ->where('custom_delivery_id', $customDeliveryId)
                ->exists();

            if ($existing) {
                return $this->error(
                    'Rating could not be saved because another request changed it. Retry the request.',
                    409
                );
            }

            throw new \RuntimeException(
                'Unable to save runner rating.'
            );
        }

        return response()->json([
            'success' => true,
            'message' => $created
                ? 'Runner rating submitted.'
                : 'Runner rating updated.',
            'data' => [
                'rating' => [
                    'rating_id' => $rating->rating_id,
                    'custom_delivery_id' =>
                        $rating->custom_delivery_id,
                    'rating' => (int) $rating->rating,
                    'review' => $rating->review,
                    'created_at' => $rating->created_at,
                    'updated_at' => $rating->updated_at,
                ],
            ],
        ], $created ? 201 : 200);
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
