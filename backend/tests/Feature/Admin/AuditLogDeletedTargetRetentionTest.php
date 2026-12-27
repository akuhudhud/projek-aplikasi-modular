<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\AccountPermission;
use App\Models\AuditLog;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class AuditLogDeletedTargetRetentionTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(
        string $name,
        string $role = 'USER'
    ): Account {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $name,
            'phone' => null,
            'email' => Str::uuid().'@example.test',
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(Account $account): string
    {
        $token = 'audit-retention-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_audit_log_is_retained_after_target_account_is_deleted(): void
    {
        $admin = $this->createAccount(
            'Audit Retention Admin',
            'SUPER_ADMIN'
        );

        AccountPermission::create([
            'account_id' => $admin->id,
            'permission_key' => 'audit_logs.view',
        ]);

        $target = $this->createAccount(
            'Audit Retention Target'
        );

        $targetId = $target->id;

        $auditLog = AuditLog::create([
            'actor_account_id' => $admin->id,
            'target_account_id' => $targetId,
            'action' => 'ACCOUNT_DELETED',
            'reason' => 'Ujian pengekalan sejarah audit',
        ]);

        DB::table('accounts')
            ->where('id', $targetId)
            ->delete();

        $this->assertDatabaseMissing('accounts', [
            'id' => $targetId,
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'id' => $auditLog->id,
            'actor_account_id' => $admin->id,
            'target_account_id' => $targetId,
            'action' => 'ACCOUNT_DELETED',
            'reason' => 'Ujian pengekalan sejarah audit',
        ]);

        $token = $this->authenticate($admin);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/audit-logs');

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.pagination.total',
                1
            )
            ->assertJsonPath(
                'data.audit_logs.0.id',
                $auditLog->id
            )
            ->assertJsonPath(
                'data.audit_logs.0.actor_account_id',
                $admin->id
            )
            ->assertJsonPath(
                'data.audit_logs.0.target_account_id',
                $targetId
            )
            ->assertJsonPath(
                'data.audit_logs.0.action',
                'ACCOUNT_DELETED'
            );
    }
}
