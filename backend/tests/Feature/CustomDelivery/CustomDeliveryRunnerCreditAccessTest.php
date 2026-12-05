<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\CustomDelivery;
use App\Services\CreditWalletService;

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

        // Tugasan yang sudah Awarded mesti kekal boleh diakses.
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

        // Tugasan aktif yang sudah diberikan juga mesti kekal dipaparkan.
        $this->withHeader(
            'Authorization',
            'Bearer '.$data['runner_token']
        )->getJson('/api/custom-deliveries?view=assigned')
            ->assertOk()
            ->assertJsonFragment([
                'custom_delivery_id' => $data['delivery_id'],
            ]);
    }
}
