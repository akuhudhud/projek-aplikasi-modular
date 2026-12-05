<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\CustomDelivery;
use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use App\Services\CreditWalletService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

class CustomDeliveryRunnerCreditAccessTest extends CustomDeliveryFeatureTestCase
{
    public function test_runner_with_zero_credit_cannot_browse_available_tasks(): void
    {
        $data = $this->createAwardedDelivery();

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($data['runner_account_id']);

        $wallet->update([
            'balance' => '0.00',
        ]);

        $this->withHeader(
            'Authorization',
            'Bearer '.$data['runner_token']
        )->getJson('/api/custom-deliveries?view=available')
            ->assertUnprocessable();
    }

    public function test_runner_with_zero_credit_can_still_access_awarded_task(): void
    {
        $data = $this->createAwardedDelivery();

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($data['runner_account_id']);

        $wallet->update([
            'balance' => '0.00',
        ]);

        $this->withHeader(
            'Authorization',
            'Bearer '.$data['runner_token']
        )->getJson('/api/custom-deliveries/'.$data['delivery_id'])
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.custom_delivery_id',
                $data['delivery_id']
            )
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_AWARDED
            );

        $this->withHeader(
            'Authorization',
            'Bearer '.$data['runner_token']
        )->getJson('/api/custom-deliveries?view=assigned')
            ->assertOk()
            ->assertJsonFragment([
                'custom_delivery_id' => $data['delivery_id'],
            ]);
    }

    public function test_runner_with_zero_credit_can_complete_existing_awarded_task(): void
    {
        Storage::fake('local');

        $data = $this->createAwardedDelivery();

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($data['runner_account_id']);

        $wallet->update([
            'balance' => '0.00',
        ]);

        $headers = [
            'Authorization' => 'Bearer '.$data['runner_token'],
        ];

        $this->withHeaders($headers)
            ->postJson(
                '/api/custom-deliveries/'.$data['delivery_id'].'/start'
            )
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_TO_PICKUP
            );

        $this->withHeaders($headers)
            ->postJson(
                '/api/custom-deliveries/'.$data['delivery_id'].'/arrive-pickup',
                [
                    'latitude' => 6.1751,
                    'longitude' => 116.2351,
                ]
            )
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_ARRIVED_PICKUP
            );

        $this->withHeaders($headers)
            ->postJson(
                '/api/custom-deliveries/'.$data['delivery_id'].'/confirm-pickup'
            )
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_TO_DROP
            );

        $this->withHeaders($headers)
            ->postJson(
                '/api/custom-deliveries/'.$data['delivery_id'].'/arrive-drop',
                [
                    'latitude' => 6.1801,
                    'longitude' => 116.2401,
                ]
            )
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_ARRIVED_DROP
            );

        $this->withHeaders($headers)
            ->post(
                '/api/custom-deliveries/'.$data['delivery_id'].'/complete',
                [
                    'completion_proof' => UploadedFile::fake()->image(
                        'completion-proof.jpg'
                    ),
                ],
                [
                    'Accept' => 'application/json',
                ]
            )
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_COMPLETED
            )
            ->assertJsonPath(
                'data.custom_delivery.fee_debit_status',
                CustomDelivery::FEE_DEBITED
            );

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $data['delivery_id'],
            'status' => CustomDelivery::STATUS_COMPLETED,
            'fee_debit_status' => CustomDelivery::FEE_DEBITED,
        ]);

        $this->assertDatabaseCount('custom_deliveries', 1);

        $wallet->refresh();

        $this->assertSame('-2.00', $wallet->balance);

        $this->assertDatabaseHas('credit_transactions', [
            'account_id' => $data['runner_account_id'],
            'type' => CreditTransaction::TYPE_PLATFORM_FEE_DEBIT,
            'direction' => CreditTransaction::DIRECTION_DEBIT,
            'amount' => '2.00',
            'reference_type' => 'CUSTOM_DELIVERY',
            'reference_id' => $data['delivery_id'],
            'idempotency_key' => 'platform-fee:'.$data['delivery_id'],
        ]);

        $this->assertDatabaseCount('credit_transactions', 1);
    }
}
