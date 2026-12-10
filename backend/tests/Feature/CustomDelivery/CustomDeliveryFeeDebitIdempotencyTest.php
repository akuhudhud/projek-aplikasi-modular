<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\Account;
use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use App\Models\CustomDelivery;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class CustomDeliveryFeeDebitIdempotencyTest extends TestCase
{
    use RefreshDatabase;

    public function test_repeated_platform_fee_debit_only_deducts_credit_once(): void
    {
        $customer = $this->createAccount(
            'Idempotency Customer',
            'idempotency-customer@example.com'
        );

        $runner = $this->createAccount(
            'Idempotency Runner',
            'idempotency-runner@example.com'
        );

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($runner->id);

        $wallet->update([
            'balance' => '50.00',
            'status' => CreditWallet::STATUS_ACTIVE,
        ]);

        $deliveryId = (string) Str::uuid();

        CustomDelivery::create([
            'custom_delivery_id' => $deliveryId,
            'customer_account_id' => $customer->id,
            'assigned_runner_account_id' => $runner->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Ujian potongan Platform Fee berulang.',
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
            'completed_at' => now(),
        ]);

        $service = app(CreditWalletService::class);

        // Potongan pertama.
        $firstTransaction = $service->debitPlatformFee($deliveryId);

        // Simulasi retry sistem.
        $secondTransaction = $service->debitPlatformFee($deliveryId);

        $this->assertNotNull($firstTransaction);
        $this->assertNotNull($secondTransaction);

        $this->assertSame(
            $firstTransaction->transaction_id,
            $secondTransaction->transaction_id
        );

        $this->assertSame(
            '48.00',
            $wallet->fresh()->balance
        );

        $this->assertDatabaseCount('credit_transactions', 1);

        $this->assertDatabaseHas('credit_transactions', [
            'account_id' => $runner->id,
            'type' => CreditTransaction::TYPE_PLATFORM_FEE_DEBIT,
            'direction' => CreditTransaction::DIRECTION_DEBIT,
            'amount' => '2.00',
            'balance_before' => '50.00',
            'balance_after' => '48.00',
            'reference_type' => 'CUSTOM_DELIVERY',
            'reference_id' => $deliveryId,
            'idempotency_key' => 'platform-fee:'.$deliveryId,
        ]);
    }

    private function createAccount(
        string $name,
        string $email
    ): Account {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $name,
            'phone' => '60'.random_int(100000000, 999999999),
            'email' => $email,
            'password' => 'Password1',
            'role' => 'USER',
            'status' => 'ACTIVE',
        ]);
    }
}
