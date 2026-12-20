<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\CreditTopUpRequest;
use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use App\Models\Session;
use App\Services\CreditTopUpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class CreditTopUpApprovalWalletStatusTest extends TestCase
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
        $token = 'credit-test-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_admin_cannot_approve_top_up_when_wallet_is_suspended(): void
    {
        $runner = $this->createAccount(
            'Suspended Approval Runner',
            'suspended-approval-runner@example.com'
        );

        $root = $this->createAccount(
            'Suspended Approval Root',
            'suspended-approval-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $topUp = app(CreditTopUpService::class)->createRequest(
            $runner->id,
            '100.00',
            'credit-top-ups/test-proof.pdf',
            'SUSPENDED-APPROVAL-REF'
        );

        $wallet = CreditWallet::query()
            ->where('account_id', $runner->id)
            ->firstOrFail();

        $wallet->update([
            'status' => CreditWallet::STATUS_SUSPENDED,
        ]);

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson(
                '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/approve'
            )
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonPath(
                'message',
                'Credit wallet is not active.'
            );

        $this->assertDatabaseHas('credit_top_up_requests', [
            'top_up_id' => $topUp->top_up_id,
            'status' => CreditTopUpRequest::STATUS_PENDING,
            'reviewed_by_account_id' => null,
            'credit_transaction_id' => null,
        ]);

        $this->assertDatabaseHas('credit_wallets', [
            'wallet_id' => $wallet->wallet_id,
            'account_id' => $runner->id,
            'balance' => '0.00',
            'status' => CreditWallet::STATUS_SUSPENDED,
        ]);

        $this->assertDatabaseMissing('credit_transactions', [
            'reference_id' => $topUp->top_up_id,
            'type' => CreditTransaction::TYPE_TOP_UP,
        ]);
    }
}
