<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\CreditTopUpRequest;
use App\Models\Session;
use App\Services\CreditTopUpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class CreditTopUpRejectReasonApiValidationTest extends TestCase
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

    private function createPendingTopUp(): array
    {
        $runner = $this->createAccount(
            'Reject API Runner',
            'reject-api-runner@example.com'
        );

        $admin = $this->createAccount(
            'Reject API Admin',
            'reject-api-admin@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $topUp = app(CreditTopUpService::class)->createRequest(
            $runner->id,
            '50.00',
            'credit-top-ups/test-proof.pdf',
            'REJECT-API-REF'
        );

        return [$admin, $topUp];
    }

    public function test_api_rejects_whitespace_only_reason(): void
    {
        [$admin, $topUp] = $this->createPendingTopUp();

        $token = $this->authenticate($admin);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson(
                '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/reject',
                [
                    'reason' => "   \t\n  ",
                ]
            )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['reason']);

        $this->assertDatabaseHas('credit_top_up_requests', [
            'top_up_id' => $topUp->top_up_id,
            'status' => CreditTopUpRequest::STATUS_PENDING,
            'rejection_reason' => null,
            'reviewed_by_account_id' => null,
            'reviewed_at' => null,
        ]);
    }

    public function test_api_rejects_reason_longer_than_1000_characters(): void
    {
        [$admin, $topUp] = $this->createPendingTopUp();

        $token = $this->authenticate($admin);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson(
                '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/reject',
                [
                    'reason' => str_repeat('A', 1001),
                ]
            )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['reason']);

        $this->assertDatabaseHas('credit_top_up_requests', [
            'top_up_id' => $topUp->top_up_id,
            'status' => CreditTopUpRequest::STATUS_PENDING,
            'rejection_reason' => null,
            'reviewed_by_account_id' => null,
            'reviewed_at' => null,
        ]);
    }

    public function test_api_accepts_reason_at_maximum_length(): void
    {
        [$admin, $topUp] = $this->createPendingTopUp();

        $token = $this->authenticate($admin);
        $reason = str_repeat('A', 1000);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson(
                '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/reject',
                [
                    'reason' => $reason,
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
            'rejection_reason' => $reason,
            'reviewed_by_account_id' => $admin->id,
        ]);
    }
}
