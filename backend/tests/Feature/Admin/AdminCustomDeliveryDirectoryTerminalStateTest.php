<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryDirectoryTerminalStateTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(
        string $name,
        string $role = 'USER'
    ): Account {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $name,
            'phone' => '60'.random_int(100000000, 999999999),
            'email' => Str::uuid().'@example.com',
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(Account $account): string
    {
        $token = 'directory-terminal-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function createDelivery(
        Account $customer,
        string $status,
        array $overrides = []
    ): CustomDelivery {
        return CustomDelivery::create(array_merge([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => null,
            'assigned_runner_account_id' => null,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Directory terminal '.$status,
            'pickup_location_snapshot' => [
                'address' => 'Pickup',
                'latitude' => 6.1,
                'longitude' => 116.1,
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop',
                'latitude' => 6.2,
                'longitude' => 116.2,
            ],
            'status' => $status,
            'expires_at' => null,
            'awarded_at' => null,
            'completed_at' => null,
            'cancelled_at' => null,
        ], $overrides));
    }

    private function assertTimestampMatches(
        array $data,
        string $field,
        Carbon $expected
    ): void {
        $this->assertNotNull(
            $data[$field] ?? null,
            $field.' mesti dipulangkan.'
        );

        $this->assertTrue(
            Carbon::parse($data[$field])->equalTo($expected),
            $field.' tidak sepadan dengan rekod asal.'
        );
    }

    public function test_directory_returns_correct_cancelled_and_expired_timestamps(): void
    {
        $root = $this->createAccount(
            'Directory Terminal Root',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Directory Terminal Customer'
        );

        $cancelledAt = Carbon::parse('2026-12-20 10:15:00');
        $expiredAt = Carbon::parse('2026-12-21 11:30:00');

        $cancelled = $this->createDelivery(
            $customer,
            CustomDelivery::STATUS_CANCELLED,
            [
                'cancelled_at' => $cancelledAt,
            ]
        );

        $expired = $this->createDelivery(
            $customer,
            CustomDelivery::STATUS_EXPIRED,
            [
                'expires_at' => $expiredAt,
            ]
        );

        $token = $this->authenticate($root);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/custom-deliveries');

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 2);

        $deliveries = collect(
            $response->json('data.custom_deliveries')
        )->keyBy('custom_delivery_id');

        $this->assertTrue(
            $deliveries->has($cancelled->custom_delivery_id)
        );

        $this->assertTrue(
            $deliveries->has($expired->custom_delivery_id)
        );

        $cancelledData = $deliveries->get(
            $cancelled->custom_delivery_id
        );

        $this->assertSame(
            CustomDelivery::STATUS_CANCELLED,
            $cancelledData['status']
        );

        $this->assertTimestampMatches(
            $cancelledData,
            'cancelled_at',
            $cancelledAt
        );

        $this->assertNull($cancelledData['expires_at']);
        $this->assertNull($cancelledData['completed_at']);

        $expiredData = $deliveries->get(
            $expired->custom_delivery_id
        );

        $this->assertSame(
            CustomDelivery::STATUS_EXPIRED,
            $expiredData['status']
        );

        $this->assertTimestampMatches(
            $expiredData,
            'expires_at',
            $expiredAt
        );

        $this->assertNull($expiredData['cancelled_at']);
        $this->assertNull($expiredData['completed_at']);
    }
}
