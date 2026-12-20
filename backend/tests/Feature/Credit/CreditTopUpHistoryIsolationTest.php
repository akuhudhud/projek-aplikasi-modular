<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\CreditTopUpRequest;
use App\Models\Session;
use App\Services\CreditTopUpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class CreditTopUpHistoryIsolationTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(string $name): Account
    {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $name,
            'phone' => '60' . random_int(100000000, 999999999),
            'email' => Str::uuid() . '@example.com',
            'password' => 'Password1',
            'role' => 'USER',
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(Account $account): string
    {
        $token = 'credit-isolation-' . Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function createTopUp(
        Account $account,
        string $amount
    ): CreditTopUpRequest {
        return app(CreditTopUpService::class)->createRequest(
            $account->id,
            $amount,
            'credit-top-ups/test-proof.pdf',
            'TEST-REFERENCE'
        );
    }

    public function test_runner_can_only_view_own_top_up_history(): void
    {
        $runnerA = $this->createAccount('Runner A');
        $runnerB = $this->createAccount('Runner B');

        $topUpA = $this->createTopUp($runnerA, '20.00');
        $topUpB = $this->createTopUp($runnerB, '50.00');

        $tokenA = $this->authenticate($runnerA);

        $response = $this->withHeader(
            'Authorization',
            'Bearer ' . $tokenA
        )->getJson('/api/me/credit/top-ups');

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.items.0.top_up_id',
                $topUpA->top_up_id
            )
            ->assertJsonMissing([
                'top_up_id' => $topUpB->top_up_id,
            ]);
    }

    public function test_runner_without_top_up_history_cannot_see_other_accounts_records(): void
    {
        $runnerA = $this->createAccount('Empty Runner');
        $runnerB = $this->createAccount('Runner With History');

        $this->createTopUp($runnerB, '75.00');

        $tokenA = $this->authenticate($runnerA);

        $this->withHeader(
            'Authorization',
            'Bearer ' . $tokenA
        )->getJson('/api/me/credit/top-ups')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 0)
            ->assertJsonCount(0, 'data.items');
    }
}
