<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\CreditTopUpRequest;
use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use App\Services\CreditTopUpService;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

class CreditTopUpBalanceLimitTest extends TestCase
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

    public function test_top_up_is_rejected_when_it_exceeds_maximum_credit_balance(): void
    {
        $runner = $this->createAccount('Balance Limit Runner');
        $reviewer = $this->createAccount('Balance Limit Reviewer');

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($runner->id);

        $wallet->update([
            'balance' => '9999999999.50',
        ]);

        $topUp = CreditTopUpRequest::query()->create([
            'top_up_id' => (string) Str::uuid(),
            'account_id' => $runner->id,
            'wallet_id' => $wallet->wallet_id,
            'reference_code' => 'CTU-' . strtoupper(Str::random(12)),
            'amount' => '1.00',
            'currency' => 'MYR',
            'payment_method' => CreditTopUpRequest::PAYMENT_METHOD_MANUAL_TRANSFER,
            'proof_path' => 'credit-top-ups/test-proof.pdf',
            'status' => CreditTopUpRequest::STATUS_PENDING,
        ]);

        try {
            app(CreditTopUpService::class)->approve(
                $topUp->top_up_id,
                $reviewer
            );

            $this->fail(
                'Expected maximum Credit balance validation to fail.'
            );
        } catch (RuntimeException $exception) {
            $this->assertSame(
                'Top Up would exceed the maximum Credit balance.',
                $exception->getMessage()
            );
        }

        $this->assertDatabaseHas('credit_wallets', [
            'wallet_id' => $wallet->wallet_id,
            'balance' => '9999999999.50',
        ]);

        $this->assertDatabaseHas('credit_top_up_requests', [
            'top_up_id' => $topUp->top_up_id,
            'status' => CreditTopUpRequest::STATUS_PENDING,
            'reviewed_by_account_id' => null,
            'credit_transaction_id' => null,
        ]);

        $this->assertDatabaseCount('credit_transactions', 0);
    }
}
