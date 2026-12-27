<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\AccountPermission;
use App\Models\AuditLog;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AuditLogResponsePrivacyTest extends TestCase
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
            'phone' => '60'.random_int(100000000, 999999999),
            'email' => $email,
            'password' => 'PrivatePassword123',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(Account $account): string
    {
        $token = 'audit-privacy-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_audit_log_response_exposes_only_approved_fields(): void
    {
        $admin = $this->createAccount(
            'Audit Privacy Admin',
            'audit-privacy-admin@example.com',
            'SUPER_ADMIN'
        );

        AccountPermission::create([
            'account_id' => $admin->id,
            'permission_key' => 'audit_logs.view',
        ]);

        $target = $this->createAccount(
            'Audit Privacy Target',
            'audit-privacy-target@example.com'
        );

        $reason = 'Audit privacy verification reason';

        $auditLog = AuditLog::create([
            'actor_account_id' => $admin->id,
            'target_account_id' => $target->id,
            'action' => 'AUDIT_PRIVACY_TEST',
            'reason' => $reason,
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
                'data.audit_logs.0.id',
                $auditLog->id
            )
            ->assertJsonPath(
                'data.audit_logs.0.actor_account_id',
                $admin->id
            )
            ->assertJsonPath(
                'data.audit_logs.0.target_account_id',
                $target->id
            )
            ->assertJsonPath(
                'data.audit_logs.0.action',
                'AUDIT_PRIVACY_TEST'
            )
            ->assertJsonPath(
                'data.audit_logs.0.reason',
                $reason
            );

        $log = $response->json('data.audit_logs.0');

        $this->assertSame(
            [
                'id',
                'actor_account_id',
                'target_account_id',
                'action',
                'reason',
                'created_at',
            ],
            array_keys($log)
        );

        $this->assertArrayNotHasKey('actor', $log);
        $this->assertArrayNotHasKey('target', $log);
        $this->assertArrayNotHasKey('email', $log);
        $this->assertArrayNotHasKey('phone', $log);
        $this->assertArrayNotHasKey('profile_name', $log);
        $this->assertArrayNotHasKey('password', $log);
        $this->assertArrayNotHasKey('role', $log);
        $this->assertArrayNotHasKey('status', $log);

        $content = $response->getContent();

        $this->assertStringNotContainsString(
            $admin->email,
            $content
        );

        $this->assertStringNotContainsString(
            $target->email,
            $content
        );

        $this->assertStringNotContainsString(
            $admin->profile_name,
            $content
        );

        $this->assertStringNotContainsString(
            $target->profile_name,
            $content
        );

        $this->assertStringNotContainsString(
            'PrivatePassword123',
            $content
        );
    }
}
