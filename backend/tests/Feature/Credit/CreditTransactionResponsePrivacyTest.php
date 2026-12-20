<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\Session;
use App\Services\CreditTopUpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class CreditTransactionResponsePrivacyTest extends TestCase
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
        $token = 'credit-transaction-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_runner_transaction_history_does_not_expose_internal_identifiers(): void
    {
        $runner = $this->createAccount(
            'Transaction Privacy Runner',
            'transaction-privacy-runner@example.com'
        );

        $root = $this->createAccount(
            'Transaction Privacy Root',
            'transaction-privacy-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $topUp = app(CreditTopUpService::class)->createRequest(
            $runner->id,
            '50.00',
            'credit-top-ups/transaction-privacy.pdf',
            'TRANSACTION-PRIVACY-REF'
        );

        app(CreditTopUpService::class)->approve(
            $topUp->top_up_id,
            $root
        );

        $token = $this->authenticate($runner);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/me/credit/transactions')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.items.0.type',
                'TOP_UP'
            )
            ->assertJsonPath(
                'data.items.0.amount',
                '50.00'
            )
            ->assertJsonPath(
                'data.items.0.direction',
                'CREDIT'
            )
            ->assertJsonMissingPath(
                'data.items.0.wallet_id'
            )
            ->assertJsonMissingPath(
                'data.items.0.account_id'
            )
            ->assertJsonMissingPath(
                'data.items.0.idempotency_key'
            )
            ->assertJsonMissingPath(
                'data.items.0.created_by_account_id'
            )
            ->assertJsonMissingPath(
                'data.items.0.reference_id'
            );
    }
}
