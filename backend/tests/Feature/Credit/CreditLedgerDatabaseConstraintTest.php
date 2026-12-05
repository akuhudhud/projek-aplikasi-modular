<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\CreditTransaction;
use App\Services\CreditWalletService;
use Illuminate\Database\QueryException;
use Illuminate\Support\Str;
use Tests\TestCase;

class CreditLedgerDatabaseConstraintTest extends TestCase
{
    use \Illuminate\Foundation\Testing\RefreshDatabase;

    private function createAccount(): Account
    {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Ledger Constraint Test',
            'phone' => '60' . random_int(100000000, 999999999),
            'email' => Str::uuid() . '@example.com',
            'password' => 'Password1',
            'role' => 'USER',
            'status' => 'ACTIVE',
        ]);
    }

    private function validTransactionData(Account $account): array
    {
        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($account->id);

        return [
            'transaction_id' => (string) Str::uuid(),
            'wallet_id' => $wallet->wallet_id,
            'account_id' => $account->id,
            'type' => CreditTransaction::TYPE_TOP_UP,
            'direction' => CreditTransaction::DIRECTION_CREDIT,
            'amount' => '10.00',
            'balance_before' => '0.00',
            'balance_after' => '10.00',
            'currency' => 'MYR',
            'reference_type' => 'TEST',
            'reference_id' => (string) Str::uuid(),
            'idempotency_key' => 'ledger-test:' . Str::uuid(),
            'description' => 'Database constraint test',
            'created_by_account_id' => null,
            'created_at' => now(),
            'updated_at' => now(),
        ];
    }

    public function test_credit_transaction_rejects_zero_amount(): void
    {
        $account = $this->createAccount();
        $data = $this->validTransactionData($account);
        $data['amount'] = '0.00';

        $this->expectException(QueryException::class);

        CreditTransaction::query()->create($data);
    }

    public function test_credit_transaction_rejects_invalid_direction(): void
    {
        $account = $this->createAccount();
        $data = $this->validTransactionData($account);
        $data['direction'] = 'SIDEWAYS';

        $this->expectException(QueryException::class);

        CreditTransaction::query()->create($data);
    }

    public function test_credit_transaction_rejects_inconsistent_balance_math(): void
    {
        $account = $this->createAccount();
        $data = $this->validTransactionData($account);
        $data['balance_after'] = '9.99';

        $this->expectException(QueryException::class);

        CreditTransaction::query()->create($data);
    }

    public function test_debit_transaction_requires_balance_to_decrease_by_amount(): void
    {
        $account = $this->createAccount();
        $data = $this->validTransactionData($account);

        $data['type'] = CreditTransaction::TYPE_PLATFORM_FEE_DEBIT;
        $data['direction'] = CreditTransaction::DIRECTION_DEBIT;
        $data['balance_before'] = '5.00';
        $data['amount'] = '7.00';
        $data['balance_after'] = '-2.00';

        CreditTransaction::query()->create($data);

        $this->assertDatabaseHas('credit_transactions', [
            'transaction_id' => $data['transaction_id'],
            'balance_after' => '-2.00',
        ]);
    }

    public function test_top_up_request_rejects_zero_amount(): void
    {
        $account = $this->createAccount();

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($account->id);

        $this->expectException(QueryException::class);

        \Illuminate\Support\Facades\DB::table(
            'credit_top_up_requests'
        )->insert([
            'top_up_id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'wallet_id' => $wallet->wallet_id,
            'reference_code' => 'CTU-' . strtoupper(Str::random(12)),
            'amount' => '0.00',
            'currency' => 'MYR',
            'payment_method' => 'MANUAL_TRANSFER',
            'proof_path' => 'credit-top-ups/test-proof.pdf',
            'status' => 'PENDING',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
