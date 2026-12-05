<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\Account;
use App\Models\CustomDeliveryQuotation;
use App\Models\Session;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CustomDeliveryQuotationResubmissionTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(string $name, string $email): Account
    {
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
            'Resubmission Runner',
            'resubmission-runner@example.com'
        );

        DB::table('accounts')
            ->where('id', $runner->id)
            ->update([
                'runner_status' => Account::RUNNER_STATUS_APPROVED,
            ]);

        $wallet = app(CreditWalletService::class)
            ->getOrCreateWallet($runner->id);

        $wallet->update(['balance' => '50.00']);

        return $runner->refresh();
    }

    private function authenticate(Account $account): string
    {
        $token = 'resubmission-'.Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_runner_can_resubmit_after_withdrawing_but_cannot_have_two_active_quotations(): void
    {
        $customer = $this->createAccount(
            'Resubmission Customer',
            'resubmission-customer@example.com'
        );

        $runner = $this->createRunner();

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        $deliveryResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson('/api/custom-deliveries', [
            'description' => 'Ujian penghantaran semula quotation.',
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

        $deliveryResponse->assertCreated();

        $deliveryId = $deliveryResponse->json(
            'data.custom_delivery.custom_delivery_id'
        );

        // Runner menghantar quotation pertama.
        $firstResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            ['amount' => '10.00']
        );

        $firstResponse->assertCreated();

        $firstQuotationId = $firstResponse->json(
            'data.quotation.quotation_id'
        );

        // Runner tidak boleh menghantar quotation aktif kedua.
        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            ['amount' => '15.00']
        )->assertUnprocessable();

        $this->assertDatabaseCount(
            'custom_delivery_quotations',
            1
        );

        // Runner menarik balik quotation pertama.
        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->deleteJson(
            '/api/custom-deliveries/'.$deliveryId
                .'/quotations/'.$firstQuotationId
        )
            ->assertOk()
            ->assertJsonPath(
                'data.quotation.status',
                CustomDeliveryQuotation::STATUS_WITHDRAWN
            );

        // Runner boleh menghantar quotation baharu.
        $secondResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            ['amount' => '15.00']
        );

        $secondResponse->assertCreated()
            ->assertJsonPath(
                'data.quotation.amount',
                '15.00'
            );

        $secondQuotationId = $secondResponse->json(
            'data.quotation.quotation_id'
        );

        $this->assertNotSame(
            $firstQuotationId,
            $secondQuotationId
        );

        // Pastikan rekod lama kekal sebagai withdrawn.
        $this->assertDatabaseHas('custom_delivery_quotations', [
            'quotation_id' => $firstQuotationId,
            'status' => CustomDeliveryQuotation::STATUS_WITHDRAWN,
        ]);

        // Rekod baharu aktif.
        $this->assertDatabaseHas('custom_delivery_quotations', [
            'quotation_id' => $secondQuotationId,
            'custom_delivery_id' => $deliveryId,
            'runner_account_id' => $runner->id,
            'status' => CustomDeliveryQuotation::STATUS_SUBMITTED,
            'amount' => '15.00',
        ]);

        $this->assertDatabaseCount(
            'custom_delivery_quotations',
            2
        );

        $this->assertDatabaseCount('custom_deliveries', 1);
    }
}
