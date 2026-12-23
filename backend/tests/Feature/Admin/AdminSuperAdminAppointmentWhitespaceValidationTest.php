<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminSuperAdminAppointmentWhitespaceValidationTest extends TestCase
{
    use RefreshDatabase;

    public function test_whitespace_only_job_title_and_reason_are_rejected(): void
    {
        $root = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Root Administrator',
            'phone' => null,
            'email' => 'appointment-whitespace-root@example.com',
            'password' => 'Password1',
            'role' => 'ROOT_SUPER_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $target = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Appointment Target',
            'phone' => null,
            'email' => 'appointment-whitespace-target@example.com',
            'password' => 'Password1',
            'role' => 'USER',
            'status' => 'ACTIVE',
        ]);

        $token = 'appointment-token-'.Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $root->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        $endpoint = '/api/admin/accounts/'.$target->id.'/appoint-super-admin';

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson($endpoint, [
                'job_title' => '   ',
                'reason' => 'Valid appointment reason.',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonPath(
                'message',
                'Job title and reason are required.'
            );

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson($endpoint, [
                'job_title' => 'Operations Manager',
                'reason' => '   ',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonPath(
                'message',
                'Job title and reason are required.'
            );

        $this->assertDatabaseHas('accounts', [
            'id' => $target->id,
            'role' => 'USER',
            'status' => 'ACTIVE',
        ]);

        $this->assertNull($target->fresh()->job_title);

        $this->assertDatabaseCount('audit_logs', 0);
    }
}
