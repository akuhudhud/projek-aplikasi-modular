<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminDashboardStatusCountsTest extends TestCase
{
    use RefreshDatabase;

    private int $phoneSequence = 0;

    private function createAccount(
        string $role,
        string $email,
        ?string $runnerStatus = null
    ): Account {
        $this->phoneSequence++;

        $account = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Dashboard Status Test',
            'email' => $email,
            'phone' => '601234'.str_pad(
                (string) $this->phoneSequence,
                5,
                '0',
                STR_PAD_LEFT
            ),
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);

        if ($runnerStatus !== null) {
            Account::query()
                ->whereKey($account->id)
                ->update([
                    'runner_status' => $runnerStatus,
                ]);

            $account->refresh();
        }

        return $account;
    }

    private function authenticate(
        Account $account,
        string $token
    ): void {
        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);
    }

    private function createDelivery(
        Account $customer,
        string $status
    ): void {
        CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Dashboard status test delivery',
            'pickup_location_snapshot' => [
                'address' => 'Pickup Test',
                'latitude' => 6.1,
                'longitude' => 116.1,
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop Test',
                'latitude' => 6.2,
                'longitude' => 116.2,
            ],
            'status' => $status,
        ]);
    }

    public function test_dashboard_counts_every_runner_and_custom_delivery_status(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'dashboard-status-admin@example.com'
        );

        $customer = $this->createAccount(
            'USER',
            'dashboard-status-customer@example.com'
        );

        $runnerStatuses = [
            Account::RUNNER_STATUS_PENDING,
            Account::RUNNER_STATUS_APPROVED,
            Account::RUNNER_STATUS_REJECTED,
            Account::RUNNER_STATUS_SUSPENDED,
        ];

        foreach ($runnerStatuses as $index => $status) {
            $this->createAccount(
                'USER',
                'dashboard-status-runner-'.$index.'@example.com',
                $status
            );
        }

        $deliveryStatuses = [
            CustomDelivery::STATUS_OPEN,
            CustomDelivery::STATUS_AWARDED,
            CustomDelivery::STATUS_ASSIGNED,
            CustomDelivery::STATUS_TO_PICKUP,
            CustomDelivery::STATUS_ARRIVED_PICKUP,
            CustomDelivery::STATUS_TO_DROP,
            CustomDelivery::STATUS_ARRIVED_DROP,
            CustomDelivery::STATUS_COMPLETED,
            CustomDelivery::STATUS_CANCELLED,
            CustomDelivery::STATUS_EXPIRED,
        ];

        foreach ($deliveryStatuses as $status) {
            $this->createDelivery($customer, $status);
        }

        $token = 'dashboard-status-admin-token';

        $this->authenticate($admin, $token);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/dashboard');

        $response->assertOk()
            ->assertJsonPath('success', true)

            // Account statistics.
            ->assertJsonPath('data.accounts.total_users', 5)
            ->assertJsonPath('data.accounts.active_users', 5)

            // Runner statistics.
            ->assertJsonPath('data.runners.total', 4)
            ->assertJsonPath(
                'data.runners.statuses.'.Account::RUNNER_STATUS_PENDING,
                1
            )
            ->assertJsonPath(
                'data.runners.statuses.'.Account::RUNNER_STATUS_APPROVED,
                1
            )
            ->assertJsonPath(
                'data.runners.statuses.'.Account::RUNNER_STATUS_REJECTED,
                1
            )
            ->assertJsonPath(
                'data.runners.statuses.'.Account::RUNNER_STATUS_SUSPENDED,
                1
            )

            // Custom Delivery statistics.
            ->assertJsonPath('data.tasks.total', 10)
            ->assertJsonPath(
                'data.tasks.statuses.'.CustomDelivery::STATUS_OPEN,
                1
            )
            ->assertJsonPath(
                'data.tasks.statuses.'.CustomDelivery::STATUS_AWARDED,
                1
            )
            ->assertJsonPath(
                'data.tasks.statuses.'.CustomDelivery::STATUS_ASSIGNED,
                1
            )
            ->assertJsonPath(
                'data.tasks.statuses.'.CustomDelivery::STATUS_TO_PICKUP,
                1
            )
            ->assertJsonPath(
                'data.tasks.statuses.'.CustomDelivery::STATUS_ARRIVED_PICKUP,
                1
            )
            ->assertJsonPath(
                'data.tasks.statuses.'.CustomDelivery::STATUS_TO_DROP,
                1
            )
            ->assertJsonPath(
                'data.tasks.statuses.'.CustomDelivery::STATUS_ARRIVED_DROP,
                1
            )
            ->assertJsonPath(
                'data.tasks.statuses.'.CustomDelivery::STATUS_COMPLETED,
                1
            )
            ->assertJsonPath(
                'data.tasks.statuses.'.CustomDelivery::STATUS_CANCELLED,
                1
            )
            ->assertJsonPath(
                'data.tasks.statuses.'.CustomDelivery::STATUS_EXPIRED,
                1
            );
    }
}
