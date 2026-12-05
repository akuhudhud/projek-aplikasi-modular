<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CustomDeliveryLifecycleIdempotencyTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(string $name, string $email): Account
    {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $name,
            'phone' => '60'.random_int(100000000, 999999999),
            'email' => $email,
            'password' => 'Password1',
            'role' => 'USER',
            'status' => 'ACTIVE',
        ]);
    }

    private function createRunner(string $name, string $email): Account
    {
        $runner = $this->createAccount($name, $email);

        DB::table('accounts')
            ->where('id', $runner->id)
            ->update([
                'runner_status' => Account::RUNNER_STATUS_APPROVED,
            ]);

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($runner->id);

        $wallet->update(['balance' => '50.00']);

        return $runner->refresh();
    }

    private function authenticate(Account $account): string
    {
        $token = 'lifecycle-'.Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_repeated_lifecycle_actions_preserve_original_progress(): void
    {
        $customer = $this->createAccount(
            'Lifecycle Customer',
            'lifecycle-customer@example.com'
        );

        $runner = $this->createRunner(
            'Lifecycle Runner',
            'lifecycle-runner@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        $created = $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson('/api/custom-deliveries', [
            'description' => 'Ujian idempotency lifecycle.',
            'pickup_location_snapshot' => [
                'address' => 'Pickup, Tuaran',
                'latitude' => 6.1750,
                'longitude' => 116.2350,
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop, Tuaran',
                'latitude' => 6.1800,
                'longitude' => 116.2400,
            ],
        ]);

        $created->assertCreated();

        $deliveryId = $created->json(
            'data.custom_delivery.custom_delivery_id'
        );

        $quotation = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            ['amount' => '10.00']
        );

        $quotation->assertCreated();

        $quotationId = $quotation->json(
            'data.quotation.quotation_id'
        );

        $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId
            .'/quotations/'.$quotationId.'/award',
            ['confirmed_fee_rate' => '20.0000']
        )->assertOk();

        // Start: repeated request must preserve the same state.
        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/start'
        )->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_TO_PICKUP
            );

        $firstStart = CustomDelivery::findOrFail($deliveryId);
        $originalStartedAt = $firstStart->started_at;

        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/start'
        )->assertOk();

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $deliveryId,
            'status' => CustomDelivery::STATUS_TO_PICKUP,
            'started_at' => $originalStartedAt,
        ]);

        // Arrive Pickup: repeated request must preserve first GPS.
        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/arrive-pickup',
            [
                'latitude' => 6.1751,
                'longitude' => 116.2351,
            ]
        )->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_ARRIVED_PICKUP
            );

        $firstPickup = CustomDelivery::findOrFail($deliveryId);
        $originalPickupArrivedAt = $firstPickup->pickup_arrived_at;

        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/arrive-pickup',
            [
                'latitude' => 6.1900,
                'longitude' => 116.2500,
            ]
        )->assertOk();

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $deliveryId,
            'status' => CustomDelivery::STATUS_ARRIVED_PICKUP,
            'pickup_arrived_at' => $originalPickupArrivedAt,
            'pickup_latitude' => 6.1751,
            'pickup_longitude' => 116.2351,
        ]);

        // Confirm Pickup: repeated request must remain successful.
        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/confirm-pickup'
        )->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_TO_DROP
            );

        $firstPickedUp = CustomDelivery::findOrFail($deliveryId);
        $originalPickedUpAt = $firstPickedUp->picked_up_at;

        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/confirm-pickup'
        )->assertOk();

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $deliveryId,
            'status' => CustomDelivery::STATUS_TO_DROP,
            'picked_up_at' => $originalPickedUpAt,
        ]);

        // Arrive Drop: repeated request must preserve first GPS.
        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/arrive-drop',
            [
                'latitude' => 6.1801,
                'longitude' => 116.2401,
            ]
        )->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_ARRIVED_DROP
            );

        $firstDrop = CustomDelivery::findOrFail($deliveryId);
        $originalDropArrivedAt = $firstDrop->drop_arrived_at;

        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/arrive-drop',
            [
                'latitude' => 6.2000,
                'longitude' => 116.2600,
            ]
        )->assertOk();

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $deliveryId,
            'status' => CustomDelivery::STATUS_ARRIVED_DROP,
            'drop_arrived_at' => $originalDropArrivedAt,
            'drop_latitude' => 6.1801,
            'drop_longitude' => 116.2401,
        ]);

        // All lifecycle actions must remain on one record.
        $this->assertDatabaseCount('custom_deliveries', 1);
    }
}
