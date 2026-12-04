<?php

namespace Tests\Feature\Marketplace;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\RunnerTaskRating;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class RunnerTaskRatingApiTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(string $name = 'Rating Test'): Account
    {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $name,
            'password' => 'Password1',
            'role' => 'USER',
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(Account $account): string
    {
        $token = 'rating-'.Str::random(40);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function createCompletedDelivery(
        Account $customer,
        Account $runner,
        string $status = CustomDelivery::STATUS_COMPLETED
    ): CustomDelivery {
        return CustomDelivery::query()->create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'assigned_runner_account_id' => $runner->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Rating test delivery.',
            'pickup_location_snapshot' => [
                'address' => 'Pickup, Tuaran',
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop, Tuaran',
            ],
            'status' => $status,
            'completed_at' => $status === CustomDelivery::STATUS_COMPLETED
                ? now()
                : null,
        ]);
    }

    private function ratingUrl(CustomDelivery $delivery): string
    {
        return '/api/custom-deliveries/'
            .$delivery->custom_delivery_id
            .'/rating';
    }

    public function test_customer_can_submit_and_update_one_rating(): void
    {
        $customer = $this->createAccount('Customer');
        $runner = $this->createAccount('Runner');

        $delivery = $this->createCompletedDelivery(
            $customer,
            $runner
        );

        $token = $this->authenticate($customer);

        $response = $this->withToken($token)
            ->postJson($this->ratingUrl($delivery), [
                'rating' => 4,
                'review' => 'Penghantaran baik.',
                'customer_account_id' => (string) Str::uuid(),
                'runner_account_id' => (string) Str::uuid(),
            ])
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.rating.rating', 4)
            ->assertJsonPath(
                'data.rating.review',
                'Penghantaran baik.'
            )
            ->assertJsonMissingPath(
                'data.rating.customer_account_id'
            )
            ->assertJsonMissingPath(
                'data.rating.runner_account_id'
            );

        $ratingId = $response->json('data.rating.rating_id');

        $this->withToken($token)
            ->patchJson($this->ratingUrl($delivery), [
                'rating' => 5,
            ])
            ->assertOk()
            ->assertJsonPath('data.rating.rating_id', $ratingId)
            ->assertJsonPath('data.rating.rating', 5)
            ->assertJsonPath(
                'data.rating.review',
                'Penghantaran baik.'
            );

        $this->assertDatabaseCount('runner_task_ratings', 1);

        $this->assertDatabaseHas('runner_task_ratings', [
            'rating_id' => $ratingId,
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'customer_account_id' => $customer->id,
            'runner_account_id' => $runner->id,
            'rating' => 5,
            'review' => 'Penghantaran baik.',
        ]);
    }

    public function test_rating_one_is_valid(): void
    {
        $customer = $this->createAccount('Customer');
        $runner = $this->createAccount('Runner');
        $delivery = $this->createCompletedDelivery($customer, $runner);
        $token = $this->authenticate($customer);

        $this->withToken($token)
            ->postJson($this->ratingUrl($delivery), [
                'rating' => 1,
            ])
            ->assertCreated()
            ->assertJsonPath('data.rating.rating', 1);

        $this->assertDatabaseCount('runner_task_ratings', 1);
    }

    public function test_patch_without_existing_rating_returns_not_found(): void
    {
        $customer = $this->createAccount('Customer');
        $runner = $this->createAccount('Runner');
        $delivery = $this->createCompletedDelivery($customer, $runner);
        $token = $this->authenticate($customer);

        $this->withToken($token)
            ->patchJson($this->ratingUrl($delivery), [
                'rating' => 4,
            ])
            ->assertNotFound()
            ->assertJsonPath('success', false);

        $this->assertDatabaseCount('runner_task_ratings', 0);
    }

    public function test_another_customer_cannot_submit_or_update_rating(): void
    {
        $customer = $this->createAccount('Owner Customer');
        $otherCustomer = $this->createAccount('Other Customer');
        $runner = $this->createAccount('Runner');

        $delivery = $this->createCompletedDelivery(
            $customer,
            $runner
        );

        $ownerToken = $this->authenticate($customer);

        $this->withToken($ownerToken)
            ->postJson($this->ratingUrl($delivery), [
                'rating' => 4,
                'review' => 'Ulasan asal.',
            ])
            ->assertCreated();

        $otherToken = $this->authenticate($otherCustomer);

        $this->withToken($otherToken)
            ->postJson($this->ratingUrl($delivery), [
                'rating' => 1,
            ])
            ->assertForbidden();

        $this->withToken($otherToken)
            ->patchJson($this->ratingUrl($delivery), [
                'rating' => 1,
            ])
            ->assertForbidden();

        $this->assertDatabaseCount('runner_task_ratings', 1);

        $this->assertDatabaseHas('runner_task_ratings', [
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'customer_account_id' => $customer->id,
            'runner_account_id' => $runner->id,
            'rating' => 4,
            'review' => 'Ulasan asal.',
        ]);
    }

    public function test_runner_cannot_rate_own_delivery(): void
    {
        $account = $this->createAccount('Runner Customer');

        $delivery = $this->createCompletedDelivery(
            $account,
            $account
        );

        $token = $this->authenticate($account);

        $this->withToken($token)
            ->postJson($this->ratingUrl($delivery), [
                'rating' => 5,
            ])
            ->assertForbidden();

        $this->assertDatabaseCount('runner_task_ratings', 0);
    }

    public function test_delivery_must_be_completed_before_rating(): void
    {
        $customer = $this->createAccount('Customer');
        $runner = $this->createAccount('Runner');
        $token = $this->authenticate($customer);

        foreach ([
            CustomDelivery::STATUS_OPEN,
            CustomDelivery::STATUS_AWARDED,
            CustomDelivery::STATUS_TO_PICKUP,
            CustomDelivery::STATUS_CANCELLED,
        ] as $status) {
            $delivery = $this->createCompletedDelivery(
                $customer,
                $runner,
                $status
            );

            $this->withToken($token)
                ->postJson($this->ratingUrl($delivery), [
                    'rating' => 5,
                ])
                ->assertUnprocessable();
        }

        $this->assertDatabaseCount('runner_task_ratings', 0);
    }

    public function test_rating_must_be_integer_between_one_and_five(): void
    {
        $customer = $this->createAccount('Customer');
        $runner = $this->createAccount('Runner');
        $delivery = $this->createCompletedDelivery($customer, $runner);
        $token = $this->authenticate($customer);

        foreach ([0, -1, 6, '4.5', 'invalid'] as $value) {
            $this->withToken($token)
                ->postJson($this->ratingUrl($delivery), [
                    'rating' => $value,
                ])
                ->assertUnprocessable();
        }

        $this->assertDatabaseCount('runner_task_ratings', 0);
    }

    public function test_rating_endpoint_requires_authentication(): void
    {
        $this->postJson(
            '/api/custom-deliveries/'.Str::uuid().'/rating',
            ['rating' => 5]
        )->assertUnauthorized();
    }

    public function test_unknown_custom_delivery_returns_not_found(): void
    {
        $customer = $this->createAccount('Customer');
        $token = $this->authenticate($customer);

        $this->withToken($token)
            ->postJson(
                '/api/custom-deliveries/'.Str::uuid().'/rating',
                ['rating' => 5]
            )
            ->assertNotFound();

        $this->assertDatabaseCount('runner_task_ratings', 0);
    }
}
