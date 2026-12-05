<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\Account;
use App\Models\Session;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CustomDeliveryQuotationAccessTest extends TestCase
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

    private function createRunner(string $name, string $email): Account
    {
        $runner = $this->createAccount($name, $email);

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
        $token = 'quotation-access-'.Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function createDelivery(
        Account $customer,
        string $token
    ): string {
        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->postJson('/api/custom-deliveries', [
            'description' => 'Ujian akses quotation.',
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

        return $response->json(
            'data.custom_delivery.custom_delivery_id'
        );
    }

    private function submitQuotation(
        string $deliveryId,
        string $runnerToken
    ): string {
        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            [
                'amount' => '10.00',
                'message' => 'Quotation ujian.',
            ]
        );

        $response->assertCreated();

        return $response->json(
            'data.quotation.quotation_id'
        );
    }

    public function test_another_customer_cannot_preview_quotation(): void
    {
        $customer = $this->createAccount(
            'Quotation Owner',
            'quotation-owner@example.com'
        );

        $anotherCustomer = $this->createAccount(
            'Another Customer',
            'another-customer@example.com'
        );

        $runner = $this->createRunner(
            'Quotation Runner',
            'quotation-runner@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $anotherCustomerToken = $this->authenticate($anotherCustomer);
        $runnerToken = $this->authenticate($runner);

        $deliveryId = $this->createDelivery(
            $customer,
            $customerToken
        );

        $quotationId = $this->submitQuotation(
            $deliveryId,
            $runnerToken
        );

        $this->withHeader(
            'Authorization',
            'Bearer '.$anotherCustomerToken
        )->getJson(
            '/api/custom-deliveries/'.$deliveryId
            .'/quotations/'.$quotationId.'/preview'
        )->assertNotFound();
    }

    public function test_runner_cannot_preview_quotation_price_breakdown(): void
    {
        $customer = $this->createAccount(
            'Preview Customer',
            'preview-customer@example.com'
        );

        $runner = $this->createRunner(
            'Preview Runner',
            'preview-runner@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        $deliveryId = $this->createDelivery(
            $customer,
            $customerToken
        );

        $quotationId = $this->submitQuotation(
            $deliveryId,
            $runnerToken
        );

        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->getJson(
            '/api/custom-deliveries/'.$deliveryId
            .'/quotations/'.$quotationId.'/preview'
        )
            ->assertForbidden()
            ->assertJsonPath(
                'success',
                false
            );
    }
}
