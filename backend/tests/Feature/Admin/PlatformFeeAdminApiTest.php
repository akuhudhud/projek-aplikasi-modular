<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\AccountPermission;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class PlatformFeeAdminApiTest extends TestCase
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
            'phone' => '60' . random_int(100000000, 999999999),
            'email' => $email,
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(Account $account): string
    {
        $token = 'platform-fee-' . Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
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

    public function test_platform_fee_settings_require_authentication(): void
    {
        $this->getJson('/api/admin/platform-fee')
            ->assertUnauthorized();

        $this->getJson('/api/admin/platform-fee/history')
            ->assertUnauthorized();

        $this->putJson('/api/admin/platform-fee', [
            'fee_rate' => '15.0000',
        ])->assertUnauthorized();
    }

    public function test_root_admin_can_view_current_platform_fee(): void
    {
        $root = $this->createAccount(
            'Platform Fee Root',
            'platform-fee-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/admin/platform-fee')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.fee_rate', '20.0000');
    }

    public function test_root_admin_can_update_platform_fee_and_history_is_recorded(): void
    {
        $root = $this->createAccount(
            'Platform Fee Root Update',
            'platform-fee-root-update@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->putJson('/api/admin/platform-fee', [
                'fee_rate' => '15.5000',
                'reason' => 'Pelarasan kadar operasi.',
            ])
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.fee_rate', '15.5000');

        $this->assertDatabaseHas('platform_fee_settings', [
            'setting_key' => 'DEFAULT',
            'fee_rate' => '15.5000',
            'updated_by_account_id' => $root->id,
        ]);

        $this->assertDatabaseHas('platform_fee_rate_histories', [
            'previous_rate' => '20.0000',
            'new_rate' => '15.5000',
            'changed_by_account_id' => $root->id,
            'reason' => 'Pelarasan kadar operasi.',
        ]);
    }

    public function test_super_admin_needs_view_permission_to_view_platform_fee(): void
    {
        $admin = $this->createAccount(
            'Platform Fee View Admin',
            'platform-fee-view-admin@example.com',
            'SUPER_ADMIN'
        );

        $this->grantPermission($admin, 'platform_fee.view');

        $token = $this->authenticate($admin);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/admin/platform-fee')
            ->assertOk();

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/admin/platform-fee/history')
            ->assertOk();
    }

    public function test_super_admin_needs_manage_permission_to_update_platform_fee(): void
    {
        $admin = $this->createAccount(
            'Platform Fee Restricted Admin',
            'platform-fee-restricted@example.com',
            'SUPER_ADMIN'
        );

        $this->grantPermission($admin, 'platform_fee.view');

        $token = $this->authenticate($admin);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->putJson('/api/admin/platform-fee', [
                'fee_rate' => '10.0000',
            ])
            ->assertForbidden();

        $this->assertDatabaseMissing('platform_fee_settings', [
            'setting_key' => 'DEFAULT',
            'fee_rate' => '10.0000',
        ]);
    }

    public function test_super_admin_with_manage_permission_can_update_platform_fee(): void
    {
        $admin = $this->createAccount(
            'Platform Fee Manager',
            'platform-fee-manager@example.com',
            'SUPER_ADMIN'
        );

        $this->grantPermission($admin, 'platform_fee.manage');

        $token = $this->authenticate($admin);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->putJson('/api/admin/platform-fee', [
                'fee_rate' => '12.5000',
                'reason' => 'Ujian perubahan kadar.',
            ])
            ->assertOk()
            ->assertJsonPath('data.fee_rate', '12.5000');
    }

    public function test_platform_fee_rejects_rate_above_one_hundred_percent(): void
    {
        $root = $this->createAccount(
            'Platform Fee Invalid Rate Root',
            'platform-fee-invalid-rate@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->putJson('/api/admin/platform-fee', [
                'fee_rate' => '100.0001',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['fee_rate']);
    }
}
