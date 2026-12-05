<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\CreditTransaction;
use App\Models\CustomDelivery;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

class CreditLedgerIntegrityTest extends TestCase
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

    private function createCompletedDelivery(
        Account $customer,
        Account $runner
    ): CustomDelivery {
        return CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'assigned_runner_account_id' => $runner->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Ujian integriti Credit Ledger.',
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
            'platform_fee_amount' => '2.00',
            'customer_total' => '12.00',
            'fee_debit_status' => CustomDelivery::FEE_DEBITED,
            'completed_at' => now(),
            'fee_debited_at' => now(),
        ]);
    }

    public function test_debited_status_rejects_transaction_with_wrong_amount(): void
    {
        $customer = $this->createAccount('Ledger Customer');
        $runner = $this->createAccount('Ledger Runner');

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($runner->id);

        $wallet->update([
            'balance' => '7.00',
        ]);

        $delivery = $this->createCompletedDelivery(
            $customer,
            $runner
        );

        CreditTransaction::query()->create([
            'transaction_id' => (string) Str::uuid(),
            'wallet_id' => $wallet->wallet_id,
            'account_id' => $runner->id,
            'type' => CreditTransaction::TYPE_PLATFORM_FEE_DEBIT,
            'direction' => CreditTransaction::DIRECTION_DEBIT,
            'amount' => '3.00',
            'balance_before' => '10.00',
            'balance_after' => '7.00',
            'currency' => 'MYR',
            'reference_type' => 'CUSTOM_DELIVERY',
            'reference_id' => $delivery->custom_delivery_id,
            'idempotency_key' => 'platform-fee:' . $delivery->custom_delivery_id,
            'description' => 'Corrupted test transaction',
        ]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage(
            'Credit ledger integrity error: transaction amount or balance mismatch.'
        );

        app(CreditWalletService::class)
            ->debitPlatformFee($delivery->custom_delivery_id);
    }

    public function test_debited_status_rejects_transaction_with_wrong_type(): void
    {
        $customer = $this->createAccount('Ledger Customer Two');
        $runner = $this->createAccount('Ledger Runner Two');

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($runner->id);

        $wallet->update([
            'balance' => '8.00',
        ]);

        $delivery = $this->createCompletedDelivery(
            $customer,
            $runner
        );

        CreditTransaction::query()->create([
            'transaction_id' => (string) Str::uuid(),
            'wallet_id' => $wallet->wallet_id,
            'account_id' => $runner->id,
            'type' => CreditTransaction::TYPE_TOP_UP,
            'direction' => CreditTransaction::DIRECTION_CREDIT,
            'amount' => '2.00',
            'balance_before' => '6.00',
            'balance_after' => '8.00',
            'currency' => 'MYR',
            'reference_type' => 'CUSTOM_DELIVERY',
            'reference_id' => $delivery->custom_delivery_id,
            'idempotency_key' => 'platform-fee:' . $delivery->custom_delivery_id,
            'description' => 'Corrupted test transaction',
        ]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage(
            'Credit ledger integrity error: transaction details mismatch.'
        );

        app(CreditWalletService::class)
            ->debitPlatformFee($delivery->custom_delivery_id);
    }
}
