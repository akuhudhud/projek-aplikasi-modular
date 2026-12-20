<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CreditWallet;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminFinanceRunnerCreditFilterTest extends TestCase
{
    use RefreshDatabase;

    private int $phoneSequence = 0;

    public function test_runner_credits_support_name_search_and_pagination(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'runner-credit-filter-admin@example.com'
        );

        $firstRunner = $this->createAccount(
            'USER',
            'runner-credit-filter-first@example.com',
            Account::RUNNER_STATUS_APPROVED,
            'North Runner One'
        );

        $secondRunner = $this->createAccount(
            'USER',
            'runner-credit-filter-second@example.com',
            Account::RUNNER_STATUS_APPROVED,
            'North Runner Two'
        );

        $pendingRunner = $this->createAccount(
            'USER',
            'runner-credit-filter-pending@example.com',
            Account::RUNNER_STATUS_PENDING,
            'North Runner Pending'
        );

        $this->createWallet($firstRunner, '-10.00');
        $this->createWallet($secondRunner, '-5.00');
        $this->createWallet($pendingRunner, '-100.00');

        $token = 'runner-credit-filter-admin-token';

        $this->authenticate($admin, $token);

        $firstPage = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/finance/runner-credits'
            .'?search='.urlencode('North Runner')
            .'&page=1'
            .'&per_page=1'
        );

        $firstPage
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.current_page', 1)
            ->assertJsonPath('data.pagination.per_page', 1)
            ->assertJsonPath('data.pagination.total', 2)
            ->assertJsonPath('data.pagination.last_page', 2)
            ->assertJsonPath(
                'data.items.0.account_id',
                $firstRunner->id
            )
            ->assertJsonPath('data.items.0.balance', -10);

        $secondPage = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/finance/runner-credits'
            .'?search='.urlencode('North Runner')
            .'&page=2'
            .'&per_page=1'
        );

        $secondPage
            ->assertOk()
            ->assertJsonPath('data.pagination.current_page', 2)
            ->assertJsonPath('data.pagination.total', 2)
            ->assertJsonPath(
                'data.items.0.account_id',
                $secondRunner->id
            )
            ->assertJsonPath('data.items.0.balance', -5);
    }

    public function test_runner_credits_support_phone_search(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'runner-credit-phone-admin@example.com'
        );

        $runner = $this->createAccount(
            'USER',
            'runner-credit-phone-runner@example.com',
            Account::RUNNER_STATUS_APPROVED,
            'Phone Search Runner'
        );

        $this->createWallet($runner, '25.00');

        $token = 'runner-credit-phone-token';

        $this->authenticate($admin, $token);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/finance/runner-credits'
            .'?search='.urlencode($runner->phone)
        );

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.items.0.account_id',
                $runner->id
            )
            ->assertJsonPath(
                'data.items.0.phone',
                $runner->phone
            )
            ->assertJsonPath(
                'data.items.0.profile_name',
                'Phone Search Runner'
            )
            ->assertJsonPath('data.items.0.balance', 25);
    }

    private function createAccount(
        string $role,
        string $email,
        ?string $runnerStatus = null,
        string $profileName = 'Finance Runner'
    ): Account {
        $this->phoneSequence++;

        $account = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $profileName,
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
                ->update([
                    'runner_status' => $runnerStatus,
                ]);

            $account->refresh();
        }

        return $account;
    }

    private function createWallet(
        Account $account,
        string $balance
    ): CreditWallet {
        return CreditWallet::create([
            'wallet_id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'balance' => $balance,
            'currency' => 'MYR',
            'status' => CreditWallet::STATUS_ACTIVE,
        ]);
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
