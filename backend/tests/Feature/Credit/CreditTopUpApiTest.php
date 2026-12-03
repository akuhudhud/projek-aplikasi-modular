<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\CreditTopUpRequest;
use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use App\Models\Session;
use App\Services\CreditTopUpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class CreditTopUpApiTest extends TestCase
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

    private function createTopUp(
        Account $account,
        string $amount = '20.00'
    ): CreditTopUpRequest {
        return app(CreditTopUpService::class)->createRequest(
            $account->id,
            $amount,
            'credit-top-ups/test-proof.pdf',
            'BANK-REF-TEST'
        );
    }

    public function test_credit_balance_requires_authentication(): void
    {
        $this->getJson('/api/me/credit')
            ->assertUnauthorized();
    }

    public function test_runner_can_view_credit_balance(): void
    {
        $runner = $this->createAccount(
            'Credit Runner',
            'credit-runner@example.com'
        );

        $token = $this->authenticate($runner);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/me/credit')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.balance', '0.00')
            ->assertJsonPath('data.currency', 'MYR')
            ->assertJsonPath('data.status', CreditWallet::STATUS_ACTIVE)
            ->assertJsonPath('data.can_access_tasks', false);

        $this->assertDatabaseHas('credit_wallets', [
            'account_id' => $runner->id,
            'balance' => '0.00',
        ]);
    }

    public function test_runner_can_submit_top_up_request_with_proof(): void
    {
        Storage::fake('local');

        $runner = $this->createAccount(
            'Top Up Runner',
            'top-up-runner@example.com'
        );

        $token = $this->authenticate($runner);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->postJson('/api/me/credit/top-ups', [
            'amount' => '50.00',
            'payment_reference' => 'TRANSFER-12345',
            'proof' => UploadedFile::fake()->create(
                'payment-proof.pdf',
                100,
                'application/pdf'
            ),
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.top_up.amount',
                '50.00'
            )
            ->assertJsonPath(
                'data.top_up.status',
                CreditTopUpRequest::STATUS_PENDING
            );

        $topUpId = $response->json('data.top_up.top_up_id');

        $this->assertDatabaseHas('credit_top_up_requests', [
            'top_up_id' => $topUpId,
            'account_id' => $runner->id,
            'amount' => '50.00',
            'status' => CreditTopUpRequest::STATUS_PENDING,
            'payment_reference' => 'TRANSFER-12345',
        ]);

        $topUp = CreditTopUpRequest::query()
            ->findOrFail($topUpId);

        Storage::disk('local')->assertExists($topUp->proof_path);
    }

    public function test_runner_cannot_submit_invalid_top_up_amount(): void
    {
        Storage::fake('local');

        $runner = $this->createAccount(
            'Invalid Top Up Runner',
            'invalid-top-up-runner@example.com'
        );

        $token = $this->authenticate($runner);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/me/credit/top-ups', [
                'amount' => '0.00',
                'payment_reference' => 'INVALID-REF',
                'proof' => UploadedFile::fake()->create(
                    'payment-proof.pdf',
                    100,
                    'application/pdf'
                ),
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['amount']);

        $this->assertDatabaseCount(
            'credit_top_up_requests',
            0
        );
    }

    public function test_runner_can_view_own_top_up_requests(): void
    {
        $runner = $this->createAccount(
            'Top Up History Runner',
            'top-up-history@example.com'
        );

        $topUp = $this->createTopUp($runner, '30.00');

        $token = $this->authenticate($runner);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/me/credit/top-ups')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.items.0.top_up_id',
                $topUp->top_up_id
            );
    }

    public function test_root_admin_can_approve_top_up_and_credit_wallet(): void
    {
        $runner = $this->createAccount(
            'Approval Runner',
            'approval-runner@example.com'
        );

        $root = $this->createAccount(
            'Credit Root Admin',
            'credit-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $topUp = $this->createTopUp($runner, '75.50');

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson(
                '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/approve'
            )
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.top_up.status',
                CreditTopUpRequest::STATUS_APPROVED
            );

        $this->assertDatabaseHas('credit_wallets', [
            'account_id' => $runner->id,
            'balance' => '75.50',
        ]);

        $this->assertDatabaseHas('credit_transactions', [
            'account_id' => $runner->id,
            'type' => CreditTransaction::TYPE_TOP_UP,
            'direction' => CreditTransaction::DIRECTION_CREDIT,
            'amount' => '75.50',
            'balance_before' => '0.00',
            'balance_after' => '75.50',
            'created_by_account_id' => $root->id,
            'idempotency_key' => 'top-up:'.$topUp->top_up_id,
        ]);
    }

    public function test_approved_top_up_cannot_be_approved_twice(): void
    {
        $runner = $this->createAccount(
            'Duplicate Approval Runner',
            'duplicate-approval-runner@example.com'
        );

        $root = $this->createAccount(
            'Duplicate Approval Root',
            'duplicate-approval-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $topUp = $this->createTopUp($runner, '25.00');

        $service = app(CreditTopUpService::class);

        $service->approve($topUp->top_up_id, $root);

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson(
                '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/approve'
            )
            ->assertUnprocessable();

        $this->assertDatabaseHas('credit_wallets', [
            'account_id' => $runner->id,
            'balance' => '25.00',
        ]);

        $this->assertDatabaseCount('credit_transactions', 1);
    }

    public function test_root_admin_can_reject_top_up_without_crediting_wallet(): void
    {
        $runner = $this->createAccount(
            'Rejected Runner',
            'rejected-runner@example.com'
        );

        $root = $this->createAccount(
            'Reject Credit Root',
            'reject-credit-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $topUp = $this->createTopUp($runner, '40.00');

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson(
                '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/reject',
                [
                    'reason' => 'Bukti pembayaran tidak sah.',
                ]
            )
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.top_up.status',
                CreditTopUpRequest::STATUS_REJECTED
            );

        $this->assertDatabaseHas('credit_top_up_requests', [
            'top_up_id' => $topUp->top_up_id,
            'status' => CreditTopUpRequest::STATUS_REJECTED,
            'rejection_reason' => 'Bukti pembayaran tidak sah.',
        ]);

        $this->assertDatabaseMissing('credit_transactions', [
            'reference_id' => $topUp->top_up_id,
        ]);

        $this->assertDatabaseHas('credit_wallets', [
            'account_id' => $runner->id,
            'balance' => '0.00',
        ]);
    }

    public function test_regular_user_cannot_review_top_up_requests(): void
    {
        $user = $this->createAccount(
            'Unauthorized Credit User',
            'unauthorized-credit@example.com'
        );

        $topUp = $this->createTopUp($user, '10.00');

        $token = $this->authenticate($user);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/credit/top-ups')
            ->assertForbidden();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson(
                '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/approve'
            )
            ->assertForbidden();
    }
}
