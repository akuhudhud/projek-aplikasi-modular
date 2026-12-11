<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use App\Models\CustomDelivery;

class CustomDeliveryPlatformFeeRetryTest extends CustomDeliveryFeatureTestCase
{
    public function test_command_debits_platform_fee_for_completed_delivery(): void
    {
        $data = $this->createAwardedDelivery();

        CustomDelivery::query()
            ->whereKey($data['delivery_id'])
            ->update([
                'status' => CustomDelivery::STATUS_COMPLETED,
                'completed_at' => now(),
            ]);

        $this->artisan('custom-delivery:retry-platform-fees')
            ->assertExitCode(0);

        $this->assertDatabaseHas('credit_transactions', [
            'account_id' => $data['runner_account_id'],
            'type' => CreditTransaction::TYPE_PLATFORM_FEE_DEBIT,
            'reference_id' => $data['delivery_id'],
            'idempotency_key' => 'platform-fee:'.$data['delivery_id'],
        ]);

        $wallet = CreditWallet::query()
            ->where('account_id', $data['runner_account_id'])
            ->firstOrFail();

        $this->assertSame('48.00', $wallet->balance);
    }

    public function test_command_retries_after_wallet_failure_is_resolved(): void
    {
        $data = $this->createAwardedDelivery();

        CustomDelivery::query()
            ->whereKey($data['delivery_id'])
            ->update([
                'status' => CustomDelivery::STATUS_COMPLETED,
                'completed_at' => now(),
            ]);

        $wallet = CreditWallet::query()
            ->where('account_id', $data['runner_account_id'])
            ->firstOrFail();

        $wallet->update([
            'status' => CreditWallet::STATUS_SUSPENDED,
        ]);

        // Percubaan pertama gagal kerana wallet digantung.
        $this->artisan('custom-delivery:retry-platform-fees')
            ->assertExitCode(0);

        $this->assertDatabaseMissing('credit_transactions', [
            'idempotency_key' => 'platform-fee:'.$data['delivery_id'],
        ]);

        $this->assertSame('50.00', $wallet->fresh()->balance);

        // Wallet diaktifkan semula.
        $wallet->update([
            'status' => CreditWallet::STATUS_ACTIVE,
        ]);

        // Percubaan kedua mesti berjaya.
        $this->artisan('custom-delivery:retry-platform-fees')
            ->assertExitCode(0);

        $this->assertDatabaseHas('credit_transactions', [
            'idempotency_key' => 'platform-fee:'.$data['delivery_id'],
            'amount' => '2.00',
        ]);

        $this->assertSame('48.00', $wallet->fresh()->balance);
    }

    public function test_repeated_command_does_not_debit_platform_fee_twice(): void
    {
        $data = $this->createAwardedDelivery();

        CustomDelivery::query()
            ->whereKey($data['delivery_id'])
            ->update([
                'status' => CustomDelivery::STATUS_COMPLETED,
                'completed_at' => now(),
            ]);

        $this->artisan('custom-delivery:retry-platform-fees')
            ->assertExitCode(0);

        $this->artisan('custom-delivery:retry-platform-fees')
            ->assertExitCode(0);

        $this->assertDatabaseCount('credit_transactions', 1);

        $wallet = CreditWallet::query()
            ->where('account_id', $data['runner_account_id'])
            ->firstOrFail();

        $this->assertSame('48.00', $wallet->balance);
    }

    public function test_command_skips_completed_delivery_with_zero_platform_fee(): void
    {
        $data = $this->createAwardedDelivery();

        CustomDelivery::query()
            ->whereKey($data['delivery_id'])
            ->update([
                'status' => CustomDelivery::STATUS_COMPLETED,
                'platform_fee_amount' => '0.00',
                'completed_at' => now(),
            ]);

        $this->artisan('custom-delivery:retry-platform-fees')
            ->assertExitCode(0);

        $this->assertDatabaseMissing('credit_transactions', [
            'idempotency_key' => 'platform-fee:'.$data['delivery_id'],
        ]);

        $wallet = CreditWallet::query()
            ->where('account_id', $data['runner_account_id'])
            ->firstOrFail();

        $this->assertSame('50.00', $wallet->balance);
    }
}
