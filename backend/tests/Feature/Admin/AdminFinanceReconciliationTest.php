<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminFinanceReconciliationTest extends TestCase
{
    use RefreshDatabase;

    private int $phoneSequence = 0;

    public function test_finance_summary_reconciles_actual_platform_debits_and_runner_income(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'finance-reconcile-admin@example.com'
        );

        $runner = $this->createAccount(
            'USER',
            'finance-reconcile-runner@example.com'
        );

        $firstDelivery = $this->createCompletedDelivery(
            $runner,
            '7.50',
            '20.00'
        );

        $secondDelivery = $this->createCompletedDelivery(
            $runner,
            '4.00',
            '30.00'
        );

        $wallet = CreditWallet::create([
            'wallet_id' => (string) Str::uuid(),
            'account_id' => $runner->id,
            'balance' => '88.50',
            'currency' => 'MYR',
            'status' => CreditWallet::STATUS_ACTIVE,
        ]);

        $this->createPlatformFeeDebit(
            $runner,
            $wallet,
            $firstDelivery,
            '7.50',
            '100.00',
            '92.50'
        );

        $this->createPlatformFeeDebit(
            $runner,
            $wallet,
            $secondDelivery,
            '4.00',
            '92.50',
            '88.50'
        );

        $token = 'finance-reconciliation-token';

        $this->authenticate($admin, $token);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/summary')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.platform_income', 11.5)
            ->assertJsonPath('data.runner_income', 50)
            ->assertJsonPath('data.completed_deliveries', 2)
            ->assertJsonPath('data.runner_credit.wallet_count', 1)
            ->assertJsonPath('data.runner_credit.total_balance', 88.5)
            ->assertJsonMissingPath('data.pending_platform_fees_count')
            ->assertJsonMissingPath('data.pending_platform_fees_total');
    }

    private function createCompletedDelivery(
        Account $runner,
        string $platformFeeAmount,
        string $quotationAmount
    ): CustomDelivery {
        $delivery = CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $runner->id,
            'assigned_runner_account_id' => $runner->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Finance reconciliation test delivery',
            'pickup_location_snapshot' => [
                'address' => 'Pickup test',
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop test',
            ],
            'status' => CustomDelivery::STATUS_COMPLETED,
            'completed_at' => now(),
            'platform_fee_rate' => '20.0000',
            'platform_fee_amount' => $platformFeeAmount,
            'customer_total' => (string) (
                (float) $quotationAmount + (float) $platformFeeAmount
            ),
            'fee_debit_status' => CustomDelivery::FEE_DEBITED,
            'fee_debited_at' => now(),
        ]);

        $quotation = CustomDeliveryQuotation::create([
            'quotation_id' => (string) Str::uuid(),
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'runner_account_id' => $runner->id,
            'amount' => $quotationAmount,
            'currency' => 'MYR',
            'status' => CustomDeliveryQuotation::STATUS_ACCEPTED,
            'accepted_at' => now(),
        ]);

        $delivery->winning_quotation_id = $quotation->quotation_id;
        $delivery->save();

        return $delivery;
    }

    private function createPlatformFeeDebit(
        Account $runner,
        CreditWallet $wallet,
        CustomDelivery $delivery,
        string $amount,
        string $balanceBefore,
        string $balanceAfter
    ): void {
        CreditTransaction::create([
            'transaction_id' => (string) Str::uuid(),
            'wallet_id' => $wallet->wallet_id,
            'account_id' => $runner->id,
            'type' => CreditTransaction::TYPE_PLATFORM_FEE_DEBIT,
            'direction' => CreditTransaction::DIRECTION_DEBIT,
            'amount' => $amount,
            'balance_before' => $balanceBefore,
            'balance_after' => $balanceAfter,
            'currency' => 'MYR',
            'reference_type' => 'CUSTOM_DELIVERY',
            'reference_id' => $delivery->custom_delivery_id,
            'idempotency_key' => 'platform-fee:'.$delivery->custom_delivery_id,
            'description' => 'Platform Fee deduction for Custom Delivery',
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

    private function createAccount(
        string $role,
        string $email
    ): Account {
        $this->phoneSequence++;

        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Finance Reconciliation Test',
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
    }
}
