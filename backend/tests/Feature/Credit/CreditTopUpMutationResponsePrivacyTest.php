<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\CreditTopUpRequest;
use App\Models\Session;
use App\Services\CreditTopUpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class CreditTopUpMutationResponsePrivacyTest extends TestCase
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
        $token = 'credit-mutation-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function createTopUp(Account $runner): CreditTopUpRequest
    {
        return app(CreditTopUpService::class)->createRequest(
            $runner->id,
            '50.00',
            'credit-top-ups/mutation-proof.pdf',
            'MUTATION-PRIVACY-REF'
        );
    }

    private function assertInternalFieldsAreHidden(
        \Illuminate\Testing\TestResponse $response
    ): void {
        $response
            ->assertJsonMissingPath('data.top_up.proof_path')
            ->assertJsonMissingPath('data.top_up.account_id')
            ->assertJsonMissingPath('data.top_up.wallet_id')
            ->assertJsonMissingPath(
                'data.top_up.reviewed_by_account_id'
            )
            ->assertJsonMissingPath(
                'data.top_up.credit_transaction_id'
            );
    }

    public function test_create_top_up_response_hides_internal_fields(): void
    {
        Storage::fake('local');

        $runner = $this->createAccount(
            'Mutation Privacy Runner',
            'mutation-privacy-runner@example.com'
        );

        $token = $this->authenticate($runner);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->postJson('/api/me/credit/top-ups', [
            'amount' => '50.00',
            'payment_reference' => 'MUTATION-CREATE-REF',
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

        $this->assertInternalFieldsAreHidden($response);
    }

    public function test_approve_top_up_response_hides_internal_fields(): void
    {
        $runner = $this->createAccount(
            'Approval Privacy Runner',
            'approval-mutation-privacy@example.com'
        );

        $root = $this->createAccount(
            'Approval Privacy Root',
            'approval-mutation-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $topUp = $this->createTopUp($runner);
        $token = $this->authenticate($root);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->postJson(
            '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/approve'
        );

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.top_up.status',
                CreditTopUpRequest::STATUS_APPROVED
            );

        $this->assertInternalFieldsAreHidden($response);
    }

    public function test_reject_top_up_response_hides_internal_fields(): void
    {
        $runner = $this->createAccount(
            'Rejection Privacy Runner',
            'rejection-mutation-privacy@example.com'
        );

        $root = $this->createAccount(
            'Rejection Privacy Root',
            'rejection-mutation-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $topUp = $this->createTopUp($runner);
        $token = $this->authenticate($root);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->postJson(
            '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/reject',
            [
                'reason' => 'Bukti pembayaran tidak sah.',
            ]
        );

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.top_up.status',
                CreditTopUpRequest::STATUS_REJECTED
            );

        $this->assertInternalFieldsAreHidden($response);
    }
}
