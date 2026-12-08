<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\AccountPermission;
use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminFinanceApiTest extends TestCase
{
    use RefreshDatabase;

    private int $phoneSequence = 0;

    private function createAccount(
        string $role,
        string $email,
        ?string $runnerStatus = null
    ): Account {
        $this->phoneSequence++;

        $account = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Finance Test',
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

    private function grantPermission(
        Account $account,
        string $permission
    ): void {
        AccountPermission::create([
            'account_id' => $account->id,
            'permission_key' => $permission,
        ]);
    }

    private function createWallet(
        Account $runner,
        string $balance
    ): CreditWallet {
        return CreditWallet::create([
            'wallet_id' => (string) Str::uuid(),
            'account_id' => $runner->id,
            'balance' => $balance,
            'currency' => 'MYR',
            'status' => CreditWallet::STATUS_ACTIVE,
        ]);
    }

    private function createTransaction(
        Account $account,
        CreditWallet $wallet,
        string $type,
        string $direction,
        string $amount,
        string $balanceBefore,
        string $balanceAfter
    ): CreditTransaction {
        return CreditTransaction::create([
            'transaction_id' => (string) Str::uuid(),
            'wallet_id' => $wallet->wallet_id,
            'account_id' => $account->id,
            'type' => $type,
            'direction' => $direction,
            'amount' => $amount,
            'balance_before' => $balanceBefore,
            'balance_after' => $balanceAfter,
            'currency' => 'MYR',
            'reference_type' => 'TEST',
            'reference_id' => (string) Str::uuid(),
            'description' => 'Finance API test',
        ]);
    }

    public function test_finance_endpoints_require_authentication(): void
    {
        $this->getJson('/api/admin/finance/summary')
            ->assertUnauthorized();

        $this->getJson('/api/admin/finance/transactions')
            ->assertUnauthorized();

        $this->getJson('/api/admin/finance/runner-credits')
            ->assertUnauthorized();
    }

    public function test_regular_user_cannot_access_finance_endpoints(): void
    {
        $user = $this->createAccount(
            'USER',
            'finance-user@example.com'
        );

        $token = 'finance-user-token';

        $this->authenticate($user, $token);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/summary')
            ->assertForbidden();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/transactions')
            ->assertForbidden();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/runner-credits')
            ->assertForbidden();
    }

    public function test_super_admin_needs_the_matching_finance_permission(): void
    {
        $admin = $this->createAccount(
            'SUPER_ADMIN',
            'finance-admin@example.com'
        );

        $token = 'finance-admin-token';

        $this->authenticate($admin, $token);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/summary')
            ->assertForbidden();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/transactions')
            ->assertForbidden();

        $this->grantPermission($admin, 'credit.view');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/summary')
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/runner-credits')
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/transactions')
            ->assertForbidden();

        $this->grantPermission($admin, 'credit.transactions.view');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/transactions')
            ->assertOk()
            ->assertJsonPath('success', true);
    }

    public function test_finance_summary_uses_credit_ledger_totals(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'finance-root@example.com'
        );

        $runner = $this->createAccount(
            'USER',
            'finance-runner@example.com',
            Account::RUNNER_STATUS_APPROVED
        );

        $wallet = $this->createWallet($runner, '75.00');

        $this->createTransaction(
            $runner,
            $wallet,
            CreditTransaction::TYPE_PLATFORM_FEE_DEBIT,
            CreditTransaction::DIRECTION_DEBIT,
            '12.00',
            '87.00',
            '75.00'
        );

        $this->createTransaction(
            $runner,
            $wallet,
            CreditTransaction::TYPE_TOP_UP,
            CreditTransaction::DIRECTION_CREDIT,
            '100.00',
            '-25.00',
            '75.00'
        );

        $token = 'finance-root-token';

        $this->authenticate($admin, $token);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/summary')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.platform_income', 12)
            ->assertJsonPath('data.top_up_total', 100)
            ->assertJsonPath('data.runner_credit.wallet_count', 1)
            ->assertJsonPath('data.runner_credit.total_balance', 75)
            ->assertJsonPath(
                'data.runner_credit.negative_balance_count',
                0
            );
    }

    public function test_transactions_endpoint_returns_paginated_credit_ledger(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'finance-ledger-root@example.com'
        );

        $runner = $this->createAccount(
            'USER',
            'finance-ledger-runner@example.com',
            Account::RUNNER_STATUS_APPROVED
        );

        $wallet = $this->createWallet($runner, '40.00');

        $transaction = $this->createTransaction(
            $runner,
            $wallet,
            CreditTransaction::TYPE_TOP_UP,
            CreditTransaction::DIRECTION_CREDIT,
            '40.00',
            '0.00',
            '40.00'
        );

        $token = 'finance-ledger-token';

        $this->authenticate($admin, $token);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/transactions?type=TOP_UP&direction=CREDIT')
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
            ->assertJsonPath('data.items.0.amount', 40)
            ->assertJsonPath('data.pagination.total', 1);
    }

    public function test_runner_credits_only_lists_approved_runners(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'finance-wallet-root@example.com'
        );

        $approvedRunner = $this->createAccount(
            'USER',
            'finance-approved-runner@example.com',
            Account::RUNNER_STATUS_APPROVED
        );

        $pendingRunner = $this->createAccount(
            'USER',
            'finance-pending-runner@example.com',
            Account::RUNNER_STATUS_PENDING
        );

        $this->createWallet($approvedRunner, '-5.00');
        $this->createWallet($pendingRunner, '90.00');

        $token = 'finance-wallet-token';

        $this->authenticate($admin, $token);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/runner-credits?negative_only=1')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.items.0.account_id',
                $approvedRunner->id
            )
            ->assertJsonPath('data.items.0.balance', -5);
    }
}
