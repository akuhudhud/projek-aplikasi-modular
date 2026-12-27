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

class AuditLogOrderingTest extends TestCase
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
        $token = 'audit-ordering-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_audit_logs_use_id_descending_when_created_at_is_identical(): void
    {
        $admin = $this->createAccount(
            'Audit Ordering Admin',
            'SUPER_ADMIN'
        );

        AccountPermission::create([
            'account_id' => $admin->id,
            'permission_key' => 'audit_logs.view',
        ]);

        $target = $this->createAccount('Audit Ordering Target');

        $sameTimestamp = now()->subMinutes(5);

        $createdLogs = [];

        foreach ([1, 2, 3] as $index) {
            $log = AuditLog::create([
                'actor_account_id' => $admin->id,
                'target_account_id' => $target->id,
                'action' => 'AUDIT_ORDER_'.$index,
                'reason' => 'Ujian susunan '.$index,
            ]);

            DB::table('audit_logs')
                ->where('id', $log->id)
                ->update([
                    'created_at' => $sameTimestamp,
                ]);

            $createdLogs[] = $log;
        }

        $expectedIds = array_map(
            fn (AuditLog $log): int => (int) $log->id,
            array_reverse($createdLogs)
        );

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
                3
            );

        $actualIds = array_map(
            fn (array $log): int => (int) $log['id'],
            $response->json('data.audit_logs')
        );

        $this->assertSame(
            $expectedIds,
            $actualIds,
            'Audit Log mesti disusun mengikut ID menurun apabila created_at sama.'
        );
    }
}
