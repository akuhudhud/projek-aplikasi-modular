<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\Account;
use App\Models\Session;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class CustomDeliveryFeatureTestCase extends TestCase
{
    use RefreshDatabase;

    protected function createAwardedDelivery(): array
    {
        $suffix = strtolower(Str::random(12));

        $customer = $this->createAccount(
            'Test Customer',
            'customer-'.$suffix.'@example.com'
        );

        $runner = $this->createRunner(
            'Test Runner',
            'runner-'.$suffix.'@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        $created = $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson('/api/custom-deliveries', [
            'description' => 'Ujian Custom Delivery.',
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

        $created->assertCreated();

        $deliveryId = $created->json(
            'data.custom_delivery.custom_delivery_id'
        );

        $this->assertNotEmpty($deliveryId);

        $quotation = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            [
                'amount' => '10.00',
                'message' => 'Kos penghantaran dan upah.',
            ]
        );

        $quotation->assertCreated();

        $quotationId = $quotation->json(
            'data.quotation.quotation_id'
        );

        $this->assertNotEmpty($quotationId);

        $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId
            .'/quotations/'.$quotationId.'/award',
            [
                'confirmed_fee_rate' => '20.0000',
            ]
        )
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.custom_delivery_id',
                $deliveryId
            );

        return [
            'delivery_id' => $deliveryId,
            'quotation_id' => $quotationId,
            'customer_token' => $customerToken,
            'runner_token' => $runnerToken,
            'customer_account_id' => $customer->id,
            'runner_account_id' => $runner->id,
        ];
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

    private function createRunner(
        string $name,
        string $email
    ): Account {
        $runner = $this->createAccount($name, $email);

        \Illuminate\Support\Facades\DB::table('accounts')
            ->where('id', $runner->id)
            ->update([
                'runner_status' => Account::RUNNER_STATUS_APPROVED,
            ]);

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($runner->id);

        $wallet->update([
            'balance' => '50.00',
        ]);

        return $runner->refresh();
    }

    private function authenticate(Account $account): string
    {
        $token = 'custom-delivery-'.Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }
}
