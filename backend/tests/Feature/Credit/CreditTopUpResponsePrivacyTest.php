<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\Session;
use App\Services\CreditTopUpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class CreditTopUpResponsePrivacyTest extends TestCase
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
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(Account $account): string
    {
        $token = 'credit-privacy-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function createTopUp(Account $runner): string
    {
        $topUp = app(CreditTopUpService::class)->createRequest(
            $runner->id,
            '25.00',
            'credit-top-ups/private-proof.pdf',
            'PRIVATE-BANK-REFERENCE'
        );

        return $topUp->top_up_id;
    }

    public function test_runner_top_up_history_does_not_expose_internal_proof_path(): void
    {
        $runner = $this->createAccount(
            'Privacy Runner',
            'privacy-runner@example.com'
        );

        $this->createTopUp($runner);

        $token = $this->authenticate($runner);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/me/credit/top-ups')
            ->assertOk()
            ->assertJsonMissingPath('data.items.0.proof_path');
    }

    public function test_admin_top_up_directory_does_not_expose_internal_proof_path(): void
    {
        $runner = $this->createAccount(
            'Admin Privacy Runner',
            'admin-privacy-runner@example.com'
        );

        $admin = $this->createAccount(
            'Privacy Root Admin',
            'privacy-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $this->createTopUp($runner);

        $token = $this->authenticate($admin);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/credit/top-ups')
            ->assertOk()
            ->assertJsonMissingPath('data.items.0.proof_path');
    }
}
