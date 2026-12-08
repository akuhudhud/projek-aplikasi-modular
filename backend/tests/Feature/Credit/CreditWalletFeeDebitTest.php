<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use App\Models\CustomDelivery;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class CreditWalletFeeDebitTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(string $name): Account
    {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $name,
            'phone' => '60'.random_int(100000000, 999999999),
            'email' => Str::uuid().'@example.com',
            'password' => 'Password1',
            'role' => 'USER',
            'status' => 'ACTIVE',
        ]);
    }

    private function createCompletedDelivery(
        Account $customer,
        Account $runner,
        string $fee = '2.00'
    ): CustomDelivery {
        return CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'assigned_runner_account_id' => $runner->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Ujian potongan Platform Fee.',
            'pickup_location_snapshot' => [
                'address' => 'Pickup, Tuaran',
                'latitude' => 6.1750,
                'longitude' => 116.2350,
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop, Tuaran',
                'latitude' => 6.1800,
                'longitude' => 116.2400,
            ],
            'status' => CustomDelivery::STATUS_COMPLETED,
            'platform_fee_rate' => '20.0000',
            'platform_fee_amount' => $fee,
            'customer_total' => '12.00',
            'fee_debit_status' => CustomDelivery::FEE_DEBIT_NOT_DUE,
            'completed_at' => now(),
        ]);
    }

    public function test_platform_fee_can_make_runner_credit_negative(): void
    {
        $customer = $this->createAccount('Fee Customer');
        $runner = $this->createAccount('Fee Runner');

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($runner->id);

        $wallet->update([
            'balance' => '1.00',
            'status' => CreditWallet::STATUS_ACTIVE,
        ]);

        $delivery = $this->createCompletedDelivery(
            $customer,
            $runner,
            '2.00'
        );

        app(CreditWalletService::class)
            ->debitPlatformFee($delivery->custom_delivery_id);

        $wallet->refresh();

        $this->assertSame('-1.00', $wallet->balance);

        $this->assertDatabaseHas('credit_transactions', [
            'account_id' => $runner->id,
            'type' => CreditTransaction::TYPE_PLATFORM_FEE_DEBIT,
            'direction' => CreditTransaction::DIRECTION_DEBIT,
            'amount' => '2.00',
            'balance_before' => '1.00',
            'balance_after' => '-1.00',
            'reference_type' => 'CUSTOM_DELIVERY',
            'reference_id' => $delivery->custom_delivery_id,
            'idempotency_key' => 'platform-fee:'.$delivery->custom_delivery_id,
        ]);

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'fee_debit_status' => CustomDelivery::FEE_DEBITED,
        ]);
    }

    public function test_repeated_platform_fee_debit_does_not_create_duplicate_transaction(): void
    {
        $customer = $this->createAccount('Idempotency Customer');
        $runner = $this->createAccount('Idempotency Runner');

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($runner->id);

        $wallet->update([
            'balance' => '10.00',
            'status' => CreditWallet::STATUS_ACTIVE,
        ]);

        $delivery = $this->createCompletedDelivery(
            $customer,
            $runner,
            '2.00'
        );

        $service = app(CreditWalletService::class);

        $firstTransaction = $service->debitPlatformFee(
            $delivery->custom_delivery_id
        );

        $secondTransaction = $service->debitPlatformFee(
            $delivery->custom_delivery_id
        );

        $this->assertNotNull($firstTransaction);
        $this->assertNotNull($secondTransaction);

        $this->assertSame(
            $firstTransaction->transaction_id,
            $secondTransaction->transaction_id
        );

        $this->assertSame(
            '8.00',
            $wallet->fresh()->balance
        );

        $this->assertDatabaseCount('credit_transactions', 1);

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'fee_debit_status' => CustomDelivery::FEE_DEBITED,
        ]);
    }

    public function test_runner_with_pending_platform_fee_cannot_access_new_tasks_even_with_positive_balance(): void
    {
        $customer = $this->createAccount('Pending Fee Customer');
        $runner = $this->createAccount('Pending Fee Runner');

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($runner->id);

        $wallet->update([
            'balance' => '50.00',
            'status' => CreditWallet::STATUS_ACTIVE,
        ]);

        $delivery = $this->createCompletedDelivery(
            $customer,
            $runner,
            '2.00'
        );

        $delivery->update([
            'fee_debit_status' => CustomDelivery::FEE_DEBIT_PENDING,
        ]);

        $service = app(CreditWalletService::class);

        $this->assertTrue(
            $service->hasOutstandingPlatformFees($runner->id)
        );

        $this->assertFalse(
            $service->hasPositiveBalance($runner->id)
        );

        $this->assertSame(
            '50.00',
            $wallet->fresh()->balance
        );
    }
}
