<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\CreditWallet;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class CreditWalletAccessTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(): Account
    {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Credit Access Runner',
            'phone' => '60' . random_int(100000000, 999999999),
            'email' => 'credit-access-' . Str::random(8) . '@example.com',
            'password' => 'Password1',
            'role' => 'USER',
            'status' => 'ACTIVE',
        ]);
    }

    public function test_active_wallet_with_positive_balance_can_access_tasks(): void
    {
        $account = $this->createAccount();

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($account->id);

        $wallet->update([
            'balance' => '10.00',
            'status' => CreditWallet::STATUS_ACTIVE,
        ]);

        $this->assertTrue(
            app(CreditWalletService::class)
                ->hasPositiveBalance($account->id)
        );
    }

    public function test_suspended_wallet_cannot_access_tasks_even_with_positive_balance(): void
    {
        $account = $this->createAccount();

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($account->id);

        $wallet->update([
            'balance' => '50.00',
            'status' => CreditWallet::STATUS_SUSPENDED,
        ]);

        $this->assertFalse(
            app(CreditWalletService::class)
                ->hasPositiveBalance($account->id)
        );
    }

    public function test_active_wallet_with_zero_balance_cannot_access_tasks(): void
    {
        $account = $this->createAccount();

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($account->id);

        $wallet->update([
            'balance' => '0.00',
            'status' => CreditWallet::STATUS_ACTIVE,
        ]);

        $this->assertFalse(
            app(CreditWalletService::class)
                ->hasPositiveBalance($account->id)
        );
    }
}
