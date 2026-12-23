<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\AuditLog;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminSuperAdminAppointmentTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(
        string $name,
        string $email,
        string $role = 'USER',
        string $status = 'ACTIVE'
    ): Account {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $name,
            'phone' => null,
            'email' => $email,
            'password' => 'Password1',
            'role' => $role,
            'status' => $status,
        ]);
    }

    private function authenticate(Account $account): static
    {
        $token = 'appointment-token-'.Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $this->withHeader(
            'Authorization',
            'Bearer '.$token
        );
    }

    public function test_appointment_requires_authentication(): void
    {
        $target = $this->createAccount(
            'Appointment Target',
            'appointment-auth-target@example.com'
        );

        $this->postJson(
            '/api/admin/accounts/'.$target->id.'/appoint-super-admin',
            [
                'job_title' => 'Operations Manager',
                'reason' => 'Operational requirement.',
            ]
        )->assertUnauthorized();
    }

    public function test_only_root_super_admin_can_appoint_super_admin(): void
    {
        $admin = $this->createAccount(
            'Regular Super Admin',
            'appointment-super-admin@example.com',
            'SUPER_ADMIN'
        );

        $target = $this->createAccount(
            'Appointment Target',
            'appointment-restricted-target@example.com'
        );

        $this->authenticate($admin)
            ->postJson(
                '/api/admin/accounts/'.$target->id.'/appoint-super-admin',
                [
                    'job_title' => 'Operations Manager',
                    'reason' => 'Operational requirement.',
                ]
            )
            ->assertForbidden()
            ->assertJsonPath('success', false);

        $this->assertSame('USER', $target->fresh()->role);
        $this->assertNull($target->fresh()->job_title);
        $this->assertDatabaseCount('audit_logs', 0);
    }

    public function test_root_can_appoint_active_user_and_record_audit_log(): void
    {
        $root = $this->createAccount(
            'Root Administrator',
            'appointment-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $target = $this->createAccount(
            'Appointment Target',
            'appointment-success-target@example.com'
        );

        $this->authenticate($root)
            ->postJson(
                '/api/admin/accounts/'.$target->id.'/appoint-super-admin',
                [
                    'job_title' => 'Operations Manager',
                    'reason' => 'Appointed to manage daily operations.',
                ]
            )
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'message',
                'Super Admin appointed successfully.'
            )
            ->assertJsonPath(
                'data.account.id',
                $target->id
            )
            ->assertJsonPath(
                'data.account.profile_name',
                'Appointment Target'
            )
            ->assertJsonPath(
                'data.account.job_title',
                'Operations Manager'
            )
            ->assertJsonPath(
                'data.account.role',
                'SUPER_ADMIN'
            )
            ->assertJsonPath(
                'data.account.status',
                'ACTIVE'
            );

        $this->assertDatabaseHas('accounts', [
            'id' => $target->id,
            'role' => 'SUPER_ADMIN',
            'job_title' => 'Operations Manager',
            'status' => 'ACTIVE',
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'actor_account_id' => $root->id,
            'target_account_id' => $target->id,
            'action' => 'SUPER_ADMIN_APPOINTED',
            'reason' => 'Appointed to manage daily operations.',
        ]);

        $this->assertSame(
            1,
            AuditLog::query()
                ->where('actor_account_id', $root->id)
                ->where('target_account_id', $target->id)
                ->where('action', 'SUPER_ADMIN_APPOINTED')
                ->count()
        );
    }

    public function test_existing_super_admin_cannot_be_appointed_again(): void
    {
        $root = $this->createAccount(
            'Root Administrator',
            'appointment-existing-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $target = $this->createAccount(
            'Existing Super Admin',
            'appointment-existing-admin@example.com',
            'SUPER_ADMIN'
        );

        $this->authenticate($root)
            ->postJson(
                '/api/admin/accounts/'.$target->id.'/appoint-super-admin',
                [
                    'job_title' => 'Operations Manager',
                    'reason' => 'Appointment attempt.',
                ]
            )
            ->assertUnprocessable();

        $this->assertSame('SUPER_ADMIN', $target->fresh()->role);
        $this->assertNull($target->fresh()->job_title);
        $this->assertDatabaseCount('audit_logs', 0);
    }

    public function test_suspended_user_cannot_be_appointed(): void
    {
        $root = $this->createAccount(
            'Root Administrator',
            'appointment-suspended-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $target = $this->createAccount(
            'Suspended User',
            'appointment-suspended-target@example.com',
            'USER',
            'SUSPENDED'
        );

        $this->authenticate($root)
            ->postJson(
                '/api/admin/accounts/'.$target->id.'/appoint-super-admin',
                [
                    'job_title' => 'Operations Manager',
                    'reason' => 'Appointment attempt.',
                ]
            )
            ->assertUnprocessable();

        $this->assertSame('USER', $target->fresh()->role);
        $this->assertSame('SUSPENDED', $target->fresh()->status);
        $this->assertNull($target->fresh()->job_title);
        $this->assertDatabaseCount('audit_logs', 0);
    }

    public function test_deactivated_user_cannot_be_appointed(): void
    {
        $root = $this->createAccount(
            'Root Administrator',
            'appointment-deactivated-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $target = $this->createAccount(
            'Deactivated User',
            'appointment-deactivated-target@example.com',
            'USER',
            'DEACTIVATED'
        );

        $this->authenticate($root)
            ->postJson(
                '/api/admin/accounts/'.$target->id.'/appoint-super-admin',
                [
                    'job_title' => 'Operations Manager',
                    'reason' => 'Appointment attempt.',
                ]
            )
            ->assertUnprocessable();

        $this->assertSame('USER', $target->fresh()->role);
        $this->assertSame('DEACTIVATED', $target->fresh()->status);
        $this->assertNull($target->fresh()->job_title);
        $this->assertDatabaseCount('audit_logs', 0);
    }

    public function test_appointment_returns_not_found_for_missing_account(): void
    {
        $root = $this->createAccount(
            'Root Administrator',
            'appointment-missing-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $missingAccountId = (string) Str::uuid();

        $this->authenticate($root)
            ->postJson(
                '/api/admin/accounts/'.$missingAccountId.'/appoint-super-admin',
                [
                    'job_title' => 'Operations Manager',
                    'reason' => 'Appointment attempt.',
                ]
            )
            ->assertNotFound();

        $this->assertDatabaseCount('audit_logs', 0);
    }

    public function test_appointment_requires_job_title_and_reason(): void
    {
        $root = $this->createAccount(
            'Root Administrator',
            'appointment-validation-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $target = $this->createAccount(
            'Validation Target',
            'appointment-validation-target@example.com'
        );

        $this->authenticate($root)
            ->postJson(
                '/api/admin/accounts/'.$target->id.'/appoint-super-admin',
                []
            )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'job_title',
                'reason',
            ]);

        $this->assertSame('USER', $target->fresh()->role);
        $this->assertDatabaseCount('audit_logs', 0);
    }

    public function test_appointment_rejects_job_title_over_100_characters(): void
    {
        $root = $this->createAccount(
            'Root Administrator',
            'appointment-title-limit-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $target = $this->createAccount(
            'Title Limit Target',
            'appointment-title-limit-target@example.com'
        );

        $this->authenticate($root)
            ->postJson(
                '/api/admin/accounts/'.$target->id.'/appoint-super-admin',
                [
                    'job_title' => str_repeat('A', 101),
                    'reason' => 'Valid appointment reason.',
                ]
            )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('job_title');

        $this->assertSame('USER', $target->fresh()->role);
        $this->assertDatabaseCount('audit_logs', 0);
    }

    public function test_appointment_rejects_reason_over_1000_characters(): void
    {
        $root = $this->createAccount(
            'Root Administrator',
            'appointment-reason-limit-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $target = $this->createAccount(
            'Reason Limit Target',
            'appointment-reason-limit-target@example.com'
        );

        $this->authenticate($root)
            ->postJson(
                '/api/admin/accounts/'.$target->id.'/appoint-super-admin',
                [
                    'job_title' => 'Operations Manager',
                    'reason' => str_repeat('R', 1001),
                ]
            )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('reason');

        $this->assertSame('USER', $target->fresh()->role);
        $this->assertDatabaseCount('audit_logs', 0);
    }
}
