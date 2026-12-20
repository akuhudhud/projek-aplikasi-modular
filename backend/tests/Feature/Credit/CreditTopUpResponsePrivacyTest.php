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

    private function assertInternalFieldsAreHidden(
        \Illuminate\Testing\TestResponse $response
    ): void {
        $response
            ->assertJsonMissingPath('data.items.0.proof_path')
            ->assertJsonMissingPath('data.items.0.account_id')
            ->assertJsonMissingPath('data.items.0.wallet_id')
            ->assertJsonMissingPath('data.items.0.reviewed_by_account_id')
            ->assertJsonMissingPath('data.items.0.credit_transaction_id');
    }

    public function test_runner_top_up_history_does_not_expose_internal_fields(): void
    {
        $runner = $this->createAccount(
            'Privacy Runner',
            'privacy-runner@example.com'
        );

        $this->createTopUp($runner);

        $token = $this->authenticate($runner);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/me/credit/top-ups');

        $response->assertOk();

        $this->assertInternalFieldsAreHidden($response);
    }

    public function test_admin_top_up_directory_does_not_expose_internal_fields(): void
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

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/credit/top-ups');

        $response->assertOk();

        $this->assertInternalFieldsAreHidden($response);
    }
}
