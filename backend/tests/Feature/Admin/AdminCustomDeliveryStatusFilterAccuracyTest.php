<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryStatusFilterAccuracyTest extends TestCase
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
        $token = 'status-accuracy-'.Str::random(24);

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
        string $status
    ): CustomDelivery {
        return CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => null,
            'assigned_runner_account_id' => null,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Status filter '.$status,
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
        ]);
    }

    public function test_each_status_filter_returns_only_matching_deliveries(): void
    {
        $admin = $this->createAccount(
            'Status Accuracy Root',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Status Accuracy Customer'
        );

        $statuses = [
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

        $deliveryIds = [];

        foreach ($statuses as $status) {
            $delivery = $this->createDelivery($customer, $status);

            $deliveryIds[$status] = $delivery->custom_delivery_id;
        }

        $token = $this->authenticate($admin);

        foreach ($statuses as $status) {
            $response = $this->withHeader(
                'Authorization',
                'Bearer '.$token
            )->getJson(
                '/api/admin/custom-deliveries?status='.$status
            );

            $response
                ->assertOk()
                ->assertJsonPath('success', true)
                ->assertJsonPath('data.pagination.total', 1)
                ->assertJsonCount(
                    1,
                    'data.custom_deliveries'
                )
                ->assertJsonPath(
                    'data.custom_deliveries.0.status',
                    $status
                )
                ->assertJsonPath(
                    'data.custom_deliveries.0.custom_delivery_id',
                    $deliveryIds[$status]
                );
        }
    }
}
