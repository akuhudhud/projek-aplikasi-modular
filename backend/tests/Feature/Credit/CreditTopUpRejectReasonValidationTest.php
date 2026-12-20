<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\CreditTopUpRequest;
use App\Models\CreditTransaction;
use App\Models\Session;
use App\Services\CreditTopUpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

class CreditTopUpRejectReasonValidationTest extends TestCase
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

    private function createTopUp(): array
    {
        $runner = $this->createAccount(
            'Reject Reason Runner',
            'reject-reason-runner@example.com'
        );

        $reviewer = $this->createAccount(
            'Reject Reason Admin',
            'reject-reason-admin@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $topUp = app(CreditTopUpService::class)->createRequest(
            $runner->id,
            '50.00',
            'credit-top-ups/test-proof.pdf',
            'REJECT-REASON-REF'
        );

        return [$runner, $reviewer, $topUp];
    }

    public function test_empty_rejection_reason_is_rejected(): void
    {
        [$runner, $reviewer, $topUp] = $this->createTopUp();

        try {
            app(CreditTopUpService::class)->reject(
                $topUp->top_up_id,
                $reviewer,
                ''
            );

            $this->fail('Expected rejection reason validation exception.');
        } catch (RuntimeException $exception) {
            $this->assertSame(
                'A rejection reason is required.',
                $exception->getMessage()
            );
        }

        $this->assertDatabaseHas('credit_top_up_requests', [
            'top_up_id' => $topUp->top_up_id,
            'account_id' => $runner->id,
            'status' => CreditTopUpRequest::STATUS_PENDING,
            'rejection_reason' => null,
            'reviewed_by_account_id' => null,
            'reviewed_at' => null,
        ]);

        $this->assertDatabaseMissing('credit_transactions', [
            'reference_id' => $topUp->top_up_id,
            'type' => CreditTransaction::TYPE_TOP_UP,
        ]);
    }

    public function test_whitespace_only_rejection_reason_is_rejected(): void
    {
        [$runner, $reviewer, $topUp] = $this->createTopUp();

        try {
            app(CreditTopUpService::class)->reject(
                $topUp->top_up_id,
                $reviewer,
                "   \t\n  "
            );

            $this->fail('Expected rejection reason validation exception.');
        } catch (RuntimeException $exception) {
            $this->assertSame(
                'A rejection reason is required.',
                $exception->getMessage()
            );
        }

        $this->assertDatabaseHas('credit_top_up_requests', [
            'top_up_id' => $topUp->top_up_id,
            'account_id' => $runner->id,
            'status' => CreditTopUpRequest::STATUS_PENDING,
            'rejection_reason' => null,
            'reviewed_by_account_id' => null,
            'reviewed_at' => null,
        ]);

        $this->assertDatabaseMissing('credit_transactions', [
            'reference_id' => $topUp->top_up_id,
            'type' => CreditTransaction::TYPE_TOP_UP,
        ]);
    }

    public function test_valid_rejection_reason_is_trimmed_before_saving(): void
    {
        [$runner, $reviewer, $topUp] = $this->createTopUp();

        $rejected = app(CreditTopUpService::class)->reject(
            $topUp->top_up_id,
            $reviewer,
            '  Bukti pembayaran tidak sah.  '
        );

        $this->assertSame(
            CreditTopUpRequest::STATUS_REJECTED,
            $rejected->status
        );

        $this->assertSame(
            'Bukti pembayaran tidak sah.',
            $rejected->rejection_reason
        );

        $this->assertDatabaseHas('credit_top_up_requests', [
            'top_up_id' => $topUp->top_up_id,
            'account_id' => $runner->id,
            'status' => CreditTopUpRequest::STATUS_REJECTED,
            'rejection_reason' => 'Bukti pembayaran tidak sah.',
            'reviewed_by_account_id' => $reviewer->id,
        ]);

        $this->assertDatabaseMissing('credit_transactions', [
            'reference_id' => $topUp->top_up_id,
            'type' => CreditTransaction::TYPE_TOP_UP,
        ]);
    }
}
