<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\CreditWallet;
use App\Models\Session;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CreditWalletTaskAccessApiTest extends TestCase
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

    private function createRunner(
        string $balance,
        string $walletStatus = CreditWallet::STATUS_ACTIVE
    ): Account {
        $runner = $this->createAccount('API Access Runner');

        DB::table('accounts')
            ->where('id', $runner->id)
            ->update([
                'runner_status' => Account::RUNNER_STATUS_APPROVED,
            ]);

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($runner->id);

        $wallet->update([
            'balance' => $balance,
            'status' => $walletStatus,
        ]);

        return $runner->refresh();
    }

    private function authenticate(Account $account): string
    {
        $token = 'credit-access-' . Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function createDelivery(Account $customer): string
    {
        $token = $this->authenticate($customer);

        $response = $this->withHeader(
            'Authorization',
            'Bearer ' . $token
        )->postJson('/api/custom-deliveries', [
            'description' => 'Permintaan penghantaran ujian.',
            'pickup_location_snapshot' => [
                'address' => 'Lokasi Pickup, Tuaran',
                'latitude' => 6.1750,
                'longitude' => 116.2350,
            ],
            'delivery_location_snapshot' => [
                'address' => 'Lokasi Drop, Tuaran',
                'latitude' => 6.1800,
                'longitude' => 116.2400,
            ],
        ]);

        $response->assertCreated();

        return (string) $response->json(
            'data.custom_delivery.custom_delivery_id'
        );
    }

    public function test_runner_with_zero_credit_cannot_browse_available_tasks(): void
    {
        $customer = $this->createAccount('Task Access Customer');
        $runner = $this->createRunner('0.00');

        $this->createDelivery($customer);

        $token = $this->authenticate($runner);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/custom-deliveries?view=available')
            ->assertUnprocessable()
            ->assertJsonPath('success', false);
    }

    public function test_runner_with_suspended_wallet_cannot_browse_available_tasks(): void
    {
        $customer = $this->createAccount('Suspended Wallet Customer');

        $runner = $this->createRunner(
            '50.00',
            CreditWallet::STATUS_SUSPENDED
        );

        $this->createDelivery($customer);

        $token = $this->authenticate($runner);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/custom-deliveries?view=available')
            ->assertUnprocessable()
            ->assertJsonPath('success', false);
    }

    public function test_runner_with_zero_credit_cannot_open_targeted_open_delivery_directly(): void
    {
        $customer = $this->createAccount('Direct Access Customer');
        $runner = $this->createRunner('0.00');

        $deliveryId = $this->createDelivery($customer);

        DB::table('custom_deliveries')
            ->where('custom_delivery_id', $deliveryId)
            ->update([
                'target_runner_account_id' => $runner->id,
            ]);

        $token = $this->authenticate($runner);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/custom-deliveries/' . $deliveryId)
            ->assertUnprocessable()
            ->assertJsonPath('success', false);
    }
}
