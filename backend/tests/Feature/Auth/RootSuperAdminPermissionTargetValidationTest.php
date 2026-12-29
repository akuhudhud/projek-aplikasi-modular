<?php

namespace Tests\Feature\Auth;

use App\Models\Account;
use App\Models\AccountPermission;
use App\Models\AuditLog;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class RootSuperAdminPermissionTargetValidationTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(string $role): Account
    {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Permission Target '.$role,
            'phone' => null,
            'email' => Str::uuid().'@example.test',
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(Account $account): string
    {
        $token = 'permission-target-'.Str::uuid();

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_view_permissions_returns_not_found_for_missing_account(): void
    {
        $root = $this->createAccount('ROOT_SUPER_ADMIN');
        $token = $this->authenticate($root);
        $missingId = (string) Str::uuid();

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/accounts/'.$missingId.'/permissions'
        )
            ->assertNotFound()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Account not found.');
    }

    public function test_update_permissions_returns_not_found_for_missing_account(): void
    {
        $root = $this->createAccount('ROOT_SUPER_ADMIN');
        $token = $this->authenticate($root);
        $missingId = (string) Str::uuid();

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->putJson(
            '/api/admin/accounts/'.$missingId.'/permissions',
            [
                'permissions' => ['accounts.view'],
                'reason' => 'Ujian akaun sasaran yang tiada.',
            ]
        )
            ->assertNotFound()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Account not found.');

        $this->assertSame(
            0,
            AuditLog::query()
                ->where('actor_account_id', $root->id)
                ->where('action', 'ADMIN_PERMISSIONS_UPDATED')
                ->count()
        );
    }

    public function test_view_permissions_rejects_account_that_is_not_super_admin(): void
    {
        $root = $this->createAccount('ROOT_SUPER_ADMIN');
        $user = $this->createAccount('USER');
        $token = $this->authenticate($root);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/accounts/'.$user->id.'/permissions'
        )
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonPath(
                'message',
                'Permissions can only be managed for appointed Super Admins.'
            );
    }

    public function test_update_permissions_rejects_account_that_is_not_super_admin(): void
    {
        $root = $this->createAccount('ROOT_SUPER_ADMIN');
        $user = $this->createAccount('USER');
        $token = $this->authenticate($root);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->putJson(
            '/api/admin/accounts/'.$user->id.'/permissions',
            [
                'permissions' => ['accounts.view'],
                'reason' => 'Ujian sekatan role sasaran.',
            ]
        );

        $response
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonPath(
                'message',
                'Permissions can only be managed for appointed Super Admins.'
            );

        $this->assertDatabaseMissing('account_permissions', [
            'account_id' => $user->id,
            'permission_key' => 'accounts.view',
        ]);

        $this->assertSame(
            0,
            AuditLog::query()
                ->where('actor_account_id', $root->id)
                ->where('target_account_id', $user->id)
                ->where('action', 'ADMIN_PERMISSIONS_UPDATED')
                ->count()
        );
    }
}
