<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\CreditTopUpRequest;
use App\Models\CreditWallet;
use App\Services\CreditTopUpService;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

class CreditTopUpOwnershipIntegrityTest extends TestCase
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

    private function createTopUp(
        Account $owner,
        CreditWallet $wallet,
        string $currency = 'MYR'
    ): CreditTopUpRequest {
        return CreditTopUpRequest::query()->create([
            'top_up_id' => (string) Str::uuid(),
            'account_id' => $owner->id,
            'wallet_id' => $wallet->wallet_id,
            'reference_code' => 'CTU-' . strtoupper(Str::random(12)),
            'amount' => '50.00',
            'currency' => $currency,
            'payment_method' => CreditTopUpRequest::PAYMENT_METHOD_MANUAL_TRANSFER,
            'proof_path' => 'credit-top-ups/test-proof.pdf',
            'status' => CreditTopUpRequest::STATUS_PENDING,
        ]);
    }

    public function test_top_up_approval_rejects_wallet_owned_by_another_account(): void
    {
        $owner = $this->createAccount('Top Up Owner');
        $otherAccount = $this->createAccount('Other Wallet Owner');
        $reviewer = $this->createAccount('Top Up Reviewer');

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($otherAccount->id);

        $topUp = $this->createTopUp($owner, $wallet);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage(
            'Top Up wallet ownership mismatch.'
        );

        app(CreditTopUpService::class)->approve(
            $topUp->top_up_id,
            $reviewer
        );
    }

    public function test_top_up_approval_rejects_currency_mismatch(): void
    {
        $owner = $this->createAccount('Currency Owner');
        $reviewer = $this->createAccount('Currency Reviewer');

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($owner->id);

        $topUp = $this->createTopUp(
            $owner,
            $wallet,
            'USD'
        );

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage(
            'Top Up wallet currency mismatch.'
        );

        app(CreditTopUpService::class)->approve(
            $topUp->top_up_id,
            $reviewer
        );
    }

    public function test_invalid_top_up_does_not_create_credit_transaction(): void
    {
        $owner = $this->createAccount('Integrity Owner');
        $otherAccount = $this->createAccount('Integrity Other');
        $reviewer = $this->createAccount('Integrity Reviewer');

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($otherAccount->id);

        $topUp = $this->createTopUp($owner, $wallet);

        try {
            app(CreditTopUpService::class)->approve(
                $topUp->top_up_id,
                $reviewer
            );

            $this->fail('Expected wallet ownership validation to fail.');
        } catch (RuntimeException $exception) {
            $this->assertSame(
                'Top Up wallet ownership mismatch.',
                $exception->getMessage()
            );
        }

        $this->assertDatabaseCount('credit_transactions', 0);

        $this->assertDatabaseHas('credit_top_up_requests', [
            'top_up_id' => $topUp->top_up_id,
            'status' => CreditTopUpRequest::STATUS_PENDING,
        ]);

        $this->assertDatabaseHas('credit_wallets', [
            'wallet_id' => $wallet->wallet_id,
            'balance' => '0.00',
        ]);
    }
}
