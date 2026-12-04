<?php

namespace Tests\Feature\Marketplace;

use App\Http\Middleware\AuthenticateWebSession;
use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class RunnerTaskRatingWebApiTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(string $name): Account
    {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $name,
            'password' => 'Password1',
            'role' => 'USER',
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticateWeb(Account $account): void
    {
        $token = 'web-rating-'.Str::random(40);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'last_activity_at' => now(),
            'ended_at' => null,
            'end_reason' => null,
        ]);

        $this->withSession([
            AuthenticateWebSession::SESSION_TOKEN_KEY => $token,
        ]);
    }

    private function createCompletedDelivery(
        Account $customer,
        Account $runner
    ): CustomDelivery {
        return CustomDelivery::query()->create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'assigned_runner_account_id' => $runner->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Rating web test delivery.',
            'pickup_location_snapshot' => [
                'address' => 'Pickup, Tuaran',
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop, Tuaran',
            ],
            'status' => CustomDelivery::STATUS_COMPLETED,
            'completed_at' => now(),
        ]);
    }

    private function ratingUrl(CustomDelivery $delivery): string
    {
        return '/web/customer/custom-deliveries/'
            .$delivery->custom_delivery_id
            .'/rating';
    }

    public function test_customer_can_submit_rating_through_web_endpoint(): void
    {
        $customer = $this->createAccount('Web Customer');
        $runner = $this->createAccount('Web Runner');

        $delivery = $this->createCompletedDelivery(
            $customer,
            $runner
        );

        $this->authenticateWeb($customer);

        $this->postJson($this->ratingUrl($delivery), [
            'rating' => 5,
            'review' => 'Runner sangat membantu.',
        ])
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.rating.rating', 5)
            ->assertJsonPath(
                'data.rating.review',
                'Runner sangat membantu.'
            )
            ->assertJsonMissingPath(
                'data.rating.customer_account_id'
            )
            ->assertJsonMissingPath(
                'data.rating.runner_account_id'
            );

        $this->assertDatabaseHas('runner_task_ratings', [
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'customer_account_id' => $customer->id,
            'runner_account_id' => $runner->id,
            'rating' => 5,
            'review' => 'Runner sangat membantu.',
        ]);

        $this->assertDatabaseCount('runner_task_ratings', 1);
    }

    public function test_customer_can_update_existing_rating_through_web_endpoint(): void
    {
        $customer = $this->createAccount('Web Customer');
        $runner = $this->createAccount('Web Runner');

        $delivery = $this->createCompletedDelivery(
            $customer,
            $runner
        );

        $this->authenticateWeb($customer);

        $firstResponse = $this->postJson(
            $this->ratingUrl($delivery),
            [
                'rating' => 3,
                'review' => 'Pengalaman sederhana.',
            ]
        )->assertCreated();

        $ratingId = $firstResponse->json(
            'data.rating.rating_id'
        );

        $this->patchJson(
            $this->ratingUrl($delivery),
            [
                'rating' => 5,
                'review' => 'Pengalaman sangat baik.',
            ]
        )
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.rating.rating_id',
                $ratingId
            )
            ->assertJsonPath('data.rating.rating', 5)
            ->assertJsonPath(
                'data.rating.review',
                'Pengalaman sangat baik.'
            );

        $this->assertDatabaseCount('runner_task_ratings', 1);

        $this->assertDatabaseHas('runner_task_ratings', [
            'rating_id' => $ratingId,
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'customer_account_id' => $customer->id,
            'runner_account_id' => $runner->id,
            'rating' => 5,
            'review' => 'Pengalaman sangat baik.',
        ]);
    }

    public function test_web_rating_endpoints_require_customer_session(): void
    {
        $url = '/web/customer/custom-deliveries/'
            .Str::uuid()
            .'/rating';

        $this->postJson($url, [
            'rating' => 5,
        ])->assertUnauthorized();

        $this->patchJson($url, [
            'rating' => 5,
        ])->assertUnauthorized();
    }

    public function test_another_customer_cannot_rate_delivery_through_web_endpoint(): void
    {
        $customer = $this->createAccount('Delivery Owner');
        $otherCustomer = $this->createAccount('Other Customer');
        $runner = $this->createAccount('Assigned Runner');

        $delivery = $this->createCompletedDelivery(
            $customer,
            $runner
        );

        $this->authenticateWeb($otherCustomer);

        $this->postJson($this->ratingUrl($delivery), [
            'rating' => 1,
            'review' => 'Ulasan tanpa kebenaran.',
        ])->assertForbidden();

        $this->assertDatabaseCount('runner_task_ratings', 0);
    }
}
