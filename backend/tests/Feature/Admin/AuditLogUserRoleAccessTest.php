<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\AccountPermission;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AuditLogUserRoleAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_regular_user_cannot_view_audit_logs_even_with_permission_record(): void
    {
        $user = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Regular Audit User',
            'phone' => null,
            'email' => Str::uuid().'@example.test',
            'password' => 'Password1',
            'role' => 'USER',
            'status' => 'ACTIVE',
        ]);

        AccountPermission::create([
            'account_id' => $user->id,
            'permission_key' => 'audit_logs.view',
        ]);

        $token = 'audit-user-access-'.Str::uuid();

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $user->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/audit-logs');

        $response
            ->assertForbidden()
            ->assertJsonPath('success', false)
            ->assertJsonPath(
                'required_permission',
                'audit_logs.view'
            );

        $this->assertDatabaseHas('account_permissions', [
            'account_id' => $user->id,
            'permission_key' => 'audit_logs.view',
        ]);
    }
}
