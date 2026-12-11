<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\Account;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class CustomDeliveryCustomerOwnershipTest extends TestCase
{
    use RefreshDatabase;

    private function createCustomer(
        string $name,
        string $email
    ): Account {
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

    private function authenticate(Account $account): string
    {
        $token = 'customer-ownership-'.Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function createDelivery(string $token): string
    {
        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->postJson('/api/custom-deliveries', [
            'description' => 'Ujian pemilikan Custom Delivery.',
            'pickup_location_snapshot' => [
                'address' => 'Lokasi Pickup, Tuaran',
                'latitude' => 6.1750,
                'longitude' => 116.2350,
            ],
            'delivery_location_snapshot' => [
                'address' => 'Lokasi Drop, Tuaran',
                'latitude' => 6.1800,
                'longitude' => 116.2400,
            ],
        ]);

        $response->assertCreated();

        return $response->json(
            'data.custom_delivery.custom_delivery_id'
        );
    }

    public function test_customer_list_only_contains_own_deliveries(): void
    {
        $customerA = $this->createCustomer(
            'Customer A',
            'ownership-customer-a@example.com'
        );

        $customerB = $this->createCustomer(
            'Customer B',
            'ownership-customer-b@example.com'
        );

        $tokenA = $this->authenticate($customerA);
        $tokenB = $this->authenticate($customerB);

        $deliveryA = $this->createDelivery($tokenA);
        $deliveryB = $this->createDelivery($tokenB);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$tokenA
        )->getJson('/api/custom-deliveries?view=mine');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(
                1,
                'data.custom_deliveries'
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $deliveryA
            );

        $visibleIds = collect(
            $response->json('data.custom_deliveries')
        )->pluck('custom_delivery_id')->all();

        $this->assertContains($deliveryA, $visibleIds);
        $this->assertNotContains($deliveryB, $visibleIds);
    }

    public function test_customer_cannot_view_another_customers_delivery_detail(): void
    {
        $customerA = $this->createCustomer(
            'Detail Customer A',
            'ownership-detail-a@example.com'
        );

        $customerB = $this->createCustomer(
            'Detail Customer B',
            'ownership-detail-b@example.com'
        );

        $tokenA = $this->authenticate($customerA);
        $tokenB = $this->authenticate($customerB);

        $deliveryB = $this->createDelivery($tokenB);

        $this->withHeader(
            'Authorization',
            'Bearer '.$tokenA
        )->getJson(
            '/api/custom-deliveries/'.$deliveryB
        )->assertNotFound();
    }
}
