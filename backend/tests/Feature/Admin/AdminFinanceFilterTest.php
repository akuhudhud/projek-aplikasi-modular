<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminFinanceFilterTest extends TestCase
{
    use RefreshDatabase;

    private int $phoneSequence = 0;

    public function test_transactions_respect_search_date_range_and_pagination(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'finance-filter-admin@example.com'
        );

        $runner = $this->createAccount(
            'USER',
            'finance-filter-runner@example.com'
        );

        $wallet = $this->createWallet($runner);

        $olderTransaction = $this->createTransaction(
            $runner,
            $wallet,
            '10.00',
            '2026-12-10 10:00:00'
        );

        $newerTransaction = $this->createTransaction(
            $runner,
            $wallet,
            '20.00',
            '2026-12-14 10:00:00'
        );

        $this->createTransaction(
            $runner,
            $wallet,
            '30.00',
            '2026-12-18 10:00:00'
        );

        $token = 'finance-filter-admin-token';

        $this->authenticate($admin, $token);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/finance/transactions'
            .'?search='.urlencode($runner->profile_name)
            .'&date_from=2026-12-10'
            .'&date_to=2026-12-15'
            .'&page=1'
            .'&per_page=1'
        );

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.current_page', 1)
            ->assertJsonPath('data.pagination.per_page', 1)
            ->assertJsonPath('data.pagination.total', 2)
            ->assertJsonPath('data.pagination.last_page', 2)
            ->assertJsonPath(
                'data.items.0.transaction_id',
                $newerTransaction->transaction_id
            );

        $secondPage = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/finance/transactions'
            .'?search='.urlencode($runner->phone)
            .'&date_from=2026-12-10'
            .'&date_to=2026-12-15'
            .'&page=2'
            .'&per_page=1'
        );

        $secondPage
            ->assertOk()
            ->assertJsonPath('data.pagination.current_page', 2)
            ->assertJsonPath('data.pagination.total', 2)
            ->assertJsonPath(
                'data.items.0.transaction_id',
                $olderTransaction->transaction_id
            );
    }

    public function test_transactions_reject_invalid_date_range(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'finance-invalid-date-admin@example.com'
        );

        $token = 'finance-invalid-date-token';

        $this->authenticate($admin, $token);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/finance/transactions'
            .'?date_from=2026-12-15'
            .'&date_to=2026-12-10'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors('date_to');
    }

    private function createAccount(
        string $role,
        string $email
    ): Account {
        $this->phoneSequence++;

        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Finance Filter Runner',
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
    }

    private function createWallet(Account $account): CreditWallet
    {
        return CreditWallet::create([
            'wallet_id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'balance' => '100.00',
            'currency' => 'MYR',
            'status' => CreditWallet::STATUS_ACTIVE,
        ]);
    }

    private function createTransaction(
        Account $account,
        CreditWallet $wallet,
        string $amount,
        string $createdAt
    ): CreditTransaction {
        $transaction = CreditTransaction::create([
            'transaction_id' => (string) Str::uuid(),
            'wallet_id' => $wallet->wallet_id,
            'account_id' => $account->id,
            'type' => CreditTransaction::TYPE_TOP_UP,
            'direction' => CreditTransaction::DIRECTION_CREDIT,
            'amount' => $amount,
            'balance_before' => '0.00',
            'balance_after' => $amount,
            'currency' => 'MYR',
            'reference_type' => 'TEST',
            'reference_id' => (string) Str::uuid(),
            'description' => 'Finance filter test',
        ]);

        DB::table('credit_transactions')
            ->where('transaction_id', $transaction->transaction_id)
            ->update([
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ]);

        return $transaction;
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
