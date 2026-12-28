<?php

namespace Tests\Feature\Auth;

use App\Models\Account;
use App\Models\AccountPermission;
use App\Models\AuditLog;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class RootSuperAdminUnknownPermissionApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_unknown_permission_is_rejected_without_changing_existing_permissions(): void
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

        $token = 'unknown-permission-'.Str::uuid();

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
                    'unknown.permission',
                ],
                'reason' => 'Ujian permission yang tidak dikenali.',
            ]
        );

        $response
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonPath(
                'message',
                'One or more permission keys are not recognised.'
            );

        $this->assertDatabaseHas('account_permissions', [
            'account_id' => $target->id,
            'permission_key' => 'accounts.view',
        ]);

        $this->assertDatabaseMissing('account_permissions', [
            'account_id' => $target->id,
            'permission_key' => 'unknown.permission',
        ]);

        $this->assertSame(
            1,
            AccountPermission::query()
                ->where('account_id', $target->id)
                ->count()
        );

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
