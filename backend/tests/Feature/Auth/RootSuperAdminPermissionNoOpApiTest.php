<?php

namespace Tests\Feature\Auth;

use App\Models\Account;
use App\Models\AccountPermission;
use App\Models\AuditLog;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class RootSuperAdminPermissionNoOpApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_submitting_the_existing_permission_set_creates_no_changes_or_audit_log(): void
    {
        $root = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Root Permission Admin',
            'phone' => null,
            'email' => Str::uuid().'@example.test',
            'password' => 'Password1',
            'role' => 'ROOT_SUPER_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $target = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Target Super Admin',
            'phone' => null,
            'email' => Str::uuid().'@example.test',
            'password' => 'Password1',
            'role' => 'SUPER_ADMIN',
            'status' => 'ACTIVE',
        ]);

        AccountPermission::create([
            'account_id' => $target->id,
            'permission_key' => 'accounts.view',
        ]);

        AccountPermission::create([
            'account_id' => $target->id,
            'permission_key' => 'audit_logs.view',
        ]);

        $token = 'permission-no-op-'.Str::uuid();

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $root->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->putJson(
            '/api/admin/accounts/'.$target->id.'/permissions',
            [
                'permissions' => [
                    'accounts.view',
                    'audit_logs.view',
                ],
                'reason' => 'Pengesahan semula akses pentadbir.',
            ]
        );

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.permissions',
                ['accounts.view', 'audit_logs.view']
            )
            ->assertJsonPath('data.changes.granted', [])
            ->assertJsonPath('data.changes.revoked', []);

        $this->assertSame(
            2,
            AccountPermission::query()
                ->where('account_id', $target->id)
                ->count()
        );

        $this->assertDatabaseHas('account_permissions', [
            'account_id' => $target->id,
            'permission_key' => 'accounts.view',
        ]);

        $this->assertDatabaseHas('account_permissions', [
            'account_id' => $target->id,
            'permission_key' => 'audit_logs.view',
        ]);

        $this->assertSame(
            0,
            AuditLog::query()
                ->where('actor_account_id', $root->id)
                ->where('target_account_id', $target->id)
                ->where('action', 'ADMIN_PERMISSIONS_UPDATED')
                ->count()
        );
    }
}
