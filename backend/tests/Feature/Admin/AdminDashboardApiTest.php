<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\AccountPermission;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminDashboardApiTest extends TestCase
{
    use RefreshDatabase;

    private int $phoneSequence = 0;

    private function createAccount(
        string $role,
        string $email
    ): Account {
        $this->phoneSequence++;

        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Dashboard Test',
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

    private function grantPermission(
        Account $account,
        string $permission
    ): void {
        AccountPermission::create([
            'account_id' => $account->id,
            'permission_key' => $permission,
        ]);
    }

    private function createDelivery(
        Account $customer,
        string $status,
        ?string $completedAt = null
    ): CustomDelivery {
        return CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Dashboard test delivery',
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
            'completed_at' => $completedAt,
        ]);
    }

    public function test_dashboard_requires_authentication(): void
    {
        $this->getJson('/api/admin/dashboard')
            ->assertUnauthorized();
    }

    public function test_regular_user_cannot_access_dashboard(): void
    {
        $user = $this->createAccount(
            'USER',
            'dashboard-user@example.com'
        );

        $token = 'dashboard-user-token';

        $this->authenticate($user, $token);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/dashboard')
            ->assertForbidden()
            ->assertJsonPath('success', false);
    }

    public function test_super_admin_can_view_dashboard_statistics_without_application_details(): void
    {
        $admin = $this->createAccount(
            'SUPER_ADMIN',
            'dashboard-admin@example.com'
        );

        $activeUser = $this->createAccount(
            'USER',
            'dashboard-active@example.com'
        );

        $suspendedUser = $this->createAccount(
            'USER',
            'dashboard-suspended@example.com'
        );

        Account::query()
            ->whereKey($suspendedUser->id)
            ->update(['status' => 'SUSPENDED']);

        Account::query()
            ->whereKey($activeUser->id)
            ->update([
                'runner_status' => Account::RUNNER_STATUS_PENDING,
            ]);

        $completedAt = now()->subHours(2);

        $this->createDelivery(
            $activeUser,
            CustomDelivery::STATUS_OPEN
        );

        $this->createDelivery(
            $activeUser,
            CustomDelivery::STATUS_COMPLETED,
            $completedAt->toDateTimeString()
        );

        $token = 'dashboard-admin-token';

        $this->authenticate($admin, $token);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/dashboard');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.accounts.total_users', 2)
            ->assertJsonPath('data.accounts.active_users', 1)
            ->assertJsonPath('data.accounts.suspended_users', 1)
            ->assertJsonPath('data.runners.total', 1)
            ->assertJsonPath('data.runner_applications.pending', 1)
            ->assertJsonPath(
                'data.runner_applications.can_view_recent',
                false
            )
            ->assertJsonPath(
                'data.runner_applications.recent',
                []
            )
            ->assertJsonPath('data.tasks.total', 2)
            ->assertJsonPath('data.tasks.statuses.OPEN', 1)
            ->assertJsonPath('data.tasks.statuses.COMPLETED', 1)
            ->assertJsonCount(7, 'data.tasks.daily_activity');
    }

    public function test_super_admin_with_runner_application_permission_can_view_recent_applications(): void
    {
        $admin = $this->createAccount(
            'SUPER_ADMIN',
            'dashboard-permitted-admin@example.com'
        );

        $runner = $this->createAccount(
            'USER',
            'dashboard-runner@example.com'
        );

        Account::query()
            ->whereKey($runner->id)
            ->update([
                'runner_status' => Account::RUNNER_STATUS_PENDING,
            ]);

        $this->grantPermission(
            $admin,
            'runner_applications.view'
        );

        $token = 'dashboard-permitted-admin-token';

        $this->authenticate($admin, $token);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/dashboard');

        $response->assertOk()
            ->assertJsonPath(
                'data.runner_applications.can_view_recent',
                true
            )
            ->assertJsonPath(
                'data.runner_applications.recent.0.id',
                $runner->id
            )
            ->assertJsonPath(
                'data.runner_applications.recent.0.profile_name',
                $runner->profile_name
            )
            ->assertJsonPath(
                'data.runner_applications.recent.0.phone',
                $runner->phone
            )
            ->assertJsonPath(
                'data.runner_applications.recent.0.email',
                $runner->email
            );
    }

    public function test_root_super_admin_can_access_dashboard_and_recent_applications(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'dashboard-root@example.com'
        );

        $token = 'dashboard-root-token';

        $this->authenticate($admin, $token);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.runner_applications.can_view_recent',
                true
            )
            ->assertJsonStructure([
                'data' => [
                    'generated_at',
                    'accounts',
                    'runners',
                    'runner_applications',
                    'tasks',
                ],
            ]);
    }

    public function test_recent_runner_applications_are_limited_to_five_and_ordered_by_latest_update(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'dashboard-recent-limit-root@example.com'
        );

        $runners = [];

        for ($index = 1; $index <= 6; $index++) {
            $runner = $this->createAccount(
                'USER',
                'dashboard-recent-runner-'.$index.'@example.com'
            );

            Account::query()
                ->whereKey($runner->id)
                ->update([
                    'runner_status' => Account::RUNNER_STATUS_PENDING,
                    'updated_at' => now()->subMinutes($index),
                ]);

            $runners[] = $runner;
        }

        $approvedRunner = $this->createAccount(
            'USER',
            'dashboard-recent-approved@example.com'
        );

        Account::query()
            ->whereKey($approvedRunner->id)
            ->update([
                'runner_status' => Account::RUNNER_STATUS_APPROVED,
            ]);

        $token = 'dashboard-recent-limit-token';

        $this->authenticate($admin, $token);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/dashboard');

        $response->assertOk()
            ->assertJsonPath(
                'data.runner_applications.can_view_recent',
                true
            )
            ->assertJsonCount(
                5,
                'data.runner_applications.recent'
            )
            ->assertJsonPath(
                'data.runner_applications.recent.0.id',
                $runners[0]->id
            )
            ->assertJsonPath(
                'data.runner_applications.recent.1.id',
                $runners[1]->id
            )
            ->assertJsonPath(
                'data.runner_applications.recent.2.id',
                $runners[2]->id
            )
            ->assertJsonPath(
                'data.runner_applications.recent.3.id',
                $runners[3]->id
            )
            ->assertJsonPath(
                'data.runner_applications.recent.4.id',
                $runners[4]->id
            )
            ->assertJsonMissing([
                'id' => $runners[5]->id,
            ])
            ->assertJsonMissing([
                'id' => $approvedRunner->id,
            ]);
    }
}
