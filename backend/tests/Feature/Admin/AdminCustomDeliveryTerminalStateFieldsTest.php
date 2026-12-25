<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryTerminalStateFieldsTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(
        string $name,
        string $email,
        string $role = 'USER'
    ): Account {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $name,
            'phone' => '60'.random_int(100000000, 999999999),
            'email' => $email,
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(Account $account): string
    {
        $token = 'terminal-state-'.Str::random(24);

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
            'description' => 'Ujian terminal state',
            'pickup_location_snapshot' => [
                'address' => 'Lokasi Pickup',
                'latitude' => 6.1,
                'longitude' => 116.1,
            ],
            'delivery_location_snapshot' => [
                'address' => 'Lokasi Drop',
                'latitude' => 6.2,
                'longitude' => 116.2,
            ],
            'status' => $status,
            'expires_at' => null,
            'awarded_at' => null,
            'assigned_at' => null,
            'started_at' => null,
            'pickup_arrived_at' => null,
            'picked_up_at' => null,
            'drop_arrived_at' => null,
            'completed_at' => null,
            'cancelled_at' => null,
            'completion_proof_path' => null,
            'platform_fee_rate' => null,
            'platform_fee_amount' => null,
            'customer_total' => null,
        ], $overrides));
    }

    private function getDetail(
        string $token,
        string $deliveryId
    ) {
        return $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries/'.$deliveryId
        );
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

    public function test_cancelled_delivery_returns_cancelled_timestamp_only(): void
    {
        $root = $this->createAccount(
            'Cancelled State Root',
            'cancelled-state-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Cancelled State Customer',
            'cancelled-state-customer@example.com'
        );

        $cancelledAt = now()
            ->subDays(2)
            ->startOfSecond();

        $delivery = $this->createDelivery(
            $customer,
            CustomDelivery::STATUS_CANCELLED,
            [
                'cancelled_at' => $cancelledAt,
            ]
        );

        $token = $this->authenticate($root);

        $response = $this->getDetail(
            $token,
            $delivery->custom_delivery_id
        );

        $response
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.custom_delivery_id',
                $delivery->custom_delivery_id
            )
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_CANCELLED
            );

        $data = $response->json('data.custom_delivery');

        $this->assertTimestampMatches(
            $data,
            'cancelled_at',
            $cancelledAt
        );

        $this->assertNull($data['expires_at']);
        $this->assertNull($data['awarded_at']);
        $this->assertNull($data['assigned_at']);
        $this->assertNull($data['started_at']);
        $this->assertNull($data['pickup_arrived_at']);
        $this->assertNull($data['picked_up_at']);
        $this->assertNull($data['drop_arrived_at']);
        $this->assertNull($data['completed_at']);

        $this->assertFalse(
            $data['has_completion_proof']
        );
    }

    public function test_expired_delivery_returns_expiry_timestamp_only(): void
    {
        $root = $this->createAccount(
            'Expired State Root',
            'expired-state-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Expired State Customer',
            'expired-state-customer@example.com'
        );

        $expiredAt = now()
            ->subDays(3)
            ->startOfSecond();

        $delivery = $this->createDelivery(
            $customer,
            CustomDelivery::STATUS_EXPIRED,
            [
                'expires_at' => $expiredAt,
            ]
        );

        $token = $this->authenticate($root);

        $response = $this->getDetail(
            $token,
            $delivery->custom_delivery_id
        );

        $response
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.custom_delivery_id',
                $delivery->custom_delivery_id
            )
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_EXPIRED
            );

        $data = $response->json('data.custom_delivery');

        $this->assertTimestampMatches(
            $data,
            'expires_at',
            $expiredAt
        );

        $this->assertNull($data['cancelled_at']);
        $this->assertNull($data['awarded_at']);
        $this->assertNull($data['assigned_at']);
        $this->assertNull($data['started_at']);
        $this->assertNull($data['pickup_arrived_at']);
        $this->assertNull($data['picked_up_at']);
        $this->assertNull($data['drop_arrived_at']);
        $this->assertNull($data['completed_at']);

        $this->assertFalse(
            $data['has_completion_proof']
        );
    }
}
