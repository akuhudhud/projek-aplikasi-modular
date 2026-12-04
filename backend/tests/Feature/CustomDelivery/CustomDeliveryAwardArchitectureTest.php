<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\Account;
use App\Models\CoreTask;
use App\Models\CustomDelivery;
use App\Models\Session;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CustomDeliveryAwardArchitectureTest extends TestCase
{
    use RefreshDatabase;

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

    private function createRunner(): Account
    {
        $runner = $this->createAccount(
            'Architecture Runner',
            'architecture-runner@example.com'
        );

        DB::table('accounts')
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
        $token = 'architecture-'.Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_award_keeps_one_custom_delivery_record_without_creating_core_task(): void
    {
        $customer = $this->createAccount(
            'Architecture Customer',
            'architecture-customer@example.com'
        );

        $runner = $this->createRunner();

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        // 1. Customer creates one Custom Delivery.
        $createResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson('/api/custom-deliveries', [
            'description' => 'Ujian integriti aliran Custom Delivery.',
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
        ]);

        $createResponse->assertCreated();

        $deliveryId = $createResponse->json(
            'data.custom_delivery.custom_delivery_id'
        );

        $this->assertNotEmpty($deliveryId);

        // 2. Runner submits quotation against the same ID.
        $quotationResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            [
                'amount' => '10.00',
                'message' => 'Kos penghantaran dan upah.',
            ]
        );

        $quotationResponse->assertCreated();

        $quotationId = $quotationResponse->json(
            'data.quotation.quotation_id'
        );

        $this->assertNotEmpty($quotationId);

        // 3. Customer awards the quotation.
        $awardResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId
                .'/quotations/'.$quotationId.'/award',
            [
                'confirmed_fee_rate' => '20.0000',
            ]
        );

        $awardResponse
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.custom_delivery.custom_delivery_id',
                $deliveryId
            )
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_AWARDED
            );

        // 4. Repeat the same Award request.
        // It must return the existing record, not create another task.
        $retryResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId
                .'/quotations/'.$quotationId.'/award',
            [
                'confirmed_fee_rate' => '20.0000',
            ]
        );

        $retryResponse
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.custom_delivery_id',
                $deliveryId
            );

        // 5. Architecture assertions.
        $this->assertDatabaseCount('custom_deliveries', 1);

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $deliveryId,
            'customer_account_id' => $customer->id,
            'assigned_runner_account_id' => $runner->id,
            'winning_quotation_id' => $quotationId,
            'status' => CustomDelivery::STATUS_AWARDED,
        ]);

        $this->assertDatabaseCount(
            'custom_delivery_quotations',
            1
        );

        $this->assertDatabaseCount('core_tasks', 0);

        $this->assertSame(
            0,
            CoreTask::query()->count()
        );
    }
}
