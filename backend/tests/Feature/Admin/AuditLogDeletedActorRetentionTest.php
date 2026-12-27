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

class AuditLogDeletedActorRetentionTest extends TestCase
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
        $token = 'audit-actor-retention-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_audit_log_is_retained_after_actor_account_is_deleted(): void
    {
        $viewer = $this->createAccount(
            'Audit Retention Viewer',
            'SUPER_ADMIN'
        );

        AccountPermission::create([
            'account_id' => $viewer->id,
            'permission_key' => 'audit_logs.view',
        ]);

        $actor = $this->createAccount(
            'Deleted Audit Actor',
            'USER'
        );

        $target = $this->createAccount(
            'Audit Actor Target',
            'USER'
        );

        $actorId = $actor->id;

        $auditLog = AuditLog::create([
            'actor_account_id' => $actorId,
            'target_account_id' => $target->id,
            'action' => 'ACCOUNT_STATUS_CHANGED',
            'reason' => 'Ujian pengekalan actor yang dipadam',
        ]);

        DB::table('accounts')
            ->where('id', $actorId)
            ->delete();

        $this->assertDatabaseMissing('accounts', [
            'id' => $actorId,
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'id' => $auditLog->id,
            'actor_account_id' => $actorId,
            'target_account_id' => $target->id,
            'action' => 'ACCOUNT_STATUS_CHANGED',
            'reason' => 'Ujian pengekalan actor yang dipadam',
        ]);

        $token = $this->authenticate($viewer);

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
                $actorId
            )
            ->assertJsonPath(
                'data.audit_logs.0.target_account_id',
                $target->id
            )
            ->assertJsonPath(
                'data.audit_logs.0.action',
                'ACCOUNT_STATUS_CHANGED'
            );
    }
}
