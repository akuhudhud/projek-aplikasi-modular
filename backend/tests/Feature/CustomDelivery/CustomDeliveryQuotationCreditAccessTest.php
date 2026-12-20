<?php

namespace Tests\Feature\CustomDelivery;

use App\Services\CreditWalletService;

class CustomDeliveryQuotationCreditAccessTest extends CustomDeliveryFeatureTestCase
{
    private function assertRunnerCannotSubmitQuotationWithBalance(
        string $balance
    ): void {
        $data = $this->createAwardedDelivery();

        // Customer mencipta satu Custom Delivery baharu yang masih OPEN.
        $created = $this->withHeader(
            'Authorization',
            'Bearer '.$data['customer_token']
        )->postJson('/api/custom-deliveries', [
            'description' => 'Ujian sekatan quotation berdasarkan Credit.',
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

        $created->assertCreated();

        $deliveryId = $created->json(
            'data.custom_delivery.custom_delivery_id'
        );

        // Tetapkan baki Credit Runner.
        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($data['runner_account_id']);

        $wallet->update([
            'balance' => $balance,
        ]);

        // Runner cuba menghantar quotation melalui API.
        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$data['runner_token']
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            [
                'amount' => '10.00',
                'message' => 'Quotation ujian.',
            ]
        );

        $response->assertUnprocessable();

        // Tiada quotation baharu boleh direkodkan.
        $this->assertDatabaseMissing('custom_delivery_quotations', [
            'custom_delivery_id' => $deliveryId,
            'runner_account_id' => $data['runner_account_id'],
        ]);
    }

    public function test_runner_with_zero_credit_cannot_submit_quotation(): void
    {
        $this->assertRunnerCannotSubmitQuotationWithBalance('0.00');
    }

    public function test_runner_with_negative_credit_cannot_submit_quotation(): void
    {
        $this->assertRunnerCannotSubmitQuotationWithBalance('-1.50');
    }
}
