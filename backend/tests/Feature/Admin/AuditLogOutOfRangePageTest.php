<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\AccountPermission;
use App\Models\AuditLog;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AuditLogOutOfRangePageTest extends TestCase
{
    use RefreshDatabase;

    public function test_page_beyond_last_page_returns_empty_records_with_pagination_metadata(): void
    {
        $admin = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Audit Pagination Admin',
            'phone' => null,
            'email' => Str::uuid().'@example.test',
            'password' => 'Password1',
            'role' => 'SUPER_ADMIN',
            'status' => 'ACTIVE',
        ]);

        AccountPermission::create([
            'account_id' => $admin->id,
            'permission_key' => 'audit_logs.view',
        ]);

        $target = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Audit Pagination Target',
            'phone' => null,
            'email' => Str::uuid().'@example.test',
            'password' => 'Password1',
            'role' => 'USER',
            'status' => 'ACTIVE',
        ]);

        for ($index = 1; $index <= 3; $index++) {
            AuditLog::create([
                'actor_account_id' => $admin->id,
                'target_account_id' => $target->id,
                'action' => 'PAGINATION_TEST_'.$index,
                'reason' => 'Ujian halaman di luar julat',
            ]);
        }

        $token = 'audit-pagination-'.Str::uuid();

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $admin->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/audit-logs?page=5&per_page=5');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.audit_logs', [])
            ->assertJsonPath('data.pagination.current_page', 5)
            ->assertJsonPath('data.pagination.last_page', 1)
            ->assertJsonPath('data.pagination.per_page', 5)
            ->assertJsonPath('data.pagination.total', 3)
            ->assertJsonPath('data.pagination.from', null)
            ->assertJsonPath('data.pagination.to', null);

        $this->assertCount(
            0,
            $response->json('data.audit_logs')
        );
    }
}
