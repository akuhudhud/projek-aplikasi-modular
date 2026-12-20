<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminFinanceResponsePrivacyTest extends TestCase
{
    use RefreshDatabase;

    private int $phoneSequence = 0;

    public function test_finance_transaction_response_does_not_expose_internal_fields(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'finance-privacy-admin@example.com'
        );

        $runner = $this->createAccount(
            'USER',
            'finance-privacy-runner@example.com',
            Account::RUNNER_STATUS_APPROVED
        );

        $wallet = CreditWallet::create([
            'wallet_id' => (string) Str::uuid(),
            'account_id' => $runner->id,
            'balance' => '50.00',
            'currency' => 'MYR',
            'status' => CreditWallet::STATUS_ACTIVE,
        ]);

        $transaction = CreditTransaction::create([
            'transaction_id' => (string) Str::uuid(),
            'wallet_id' => $wallet->wallet_id,
            'account_id' => $runner->id,
            'type' => CreditTransaction::TYPE_TOP_UP,
            'direction' => CreditTransaction::DIRECTION_CREDIT,
            'amount' => '50.00',
            'balance_before' => '0.00',
            'balance_after' => '50.00',
            'currency' => 'MYR',
            'reference_type' => 'TEST',
            'reference_id' => (string) Str::uuid(),
            'idempotency_key' => 'finance-privacy-test-key',
            'description' => 'Finance privacy test',
        ]);

        $token = 'finance-privacy-admin-token';

        $this->authenticate($admin, $token);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/finance/transactions');

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.items.0.transaction_id',
                $transaction->transaction_id
            )
            ->assertJsonPath(
                'data.items.0.profile_name',
                $runner->profile_name
            )
            ->assertJsonPath('data.items.0.amount', 50);

        $response
            ->assertJsonMissingPath('data.items.0.wallet_id')
            ->assertJsonMissingPath('data.items.0.idempotency_key')
            ->assertJsonMissingPath('data.items.0.created_by_account_id')
            ->assertJsonMissingPath('data.items.0.email')
            ->assertJsonMissingPath('data.items.0.password');
    }

    private function createAccount(
        string $role,
        string $email,
        ?string $runnerStatus = null
    ): Account {
        $this->phoneSequence++;

        $account = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Finance Privacy Test',
            'email' => $email,
            'phone' => '601234'.str_pad(
                (string) $this->phoneSequence,
                5,
                '0',
                STR_PAD_LEFT
            ),
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);

        if ($runnerStatus !== null) {
            Account::query()
                ->whereKey($account->id)
                ->update(['runner_status' => $runnerStatus]);

            $account->refresh();
        }

        return $account;
    }

    private function authenticate(
        Account $account,
        string $token
    ): void {
        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);
    }
}
