<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Models\Session;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CustomDeliveryQuotationExpiryTest extends TestCase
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

        $wallet->update(['balance' => '50.00']);

        return $runner->refresh();
    }

    private function authenticate(Account $account): string
    {
        $token = 'expiry-'.Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_expired_delivery_and_submitted_quotations_are_marked_expired(): void
    {
        $customer = $this->createAccount(
            'Expiry Customer',
            'expiry-customer@example.com'
        );

        $runner = $this->createRunner(
            'Expiry Runner',
            'expiry-runner@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        $created = $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson('/api/custom-deliveries', [
            'description' => 'Ujian Custom Delivery luput.',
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

        $quotation = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            ['amount' => '10.00']
        );

        $quotation->assertCreated();

        $quotationId = $quotation->json(
            'data.quotation.quotation_id'
        );

        // Jadikan request telah luput.
        DB::table('custom_deliveries')
            ->where('custom_delivery_id', $deliveryId)
            ->update([
                'expires_at' => now()->subMinute(),
            ]);

        // Cubaan quotation baharu mencetuskan proses expiry.
        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            ['amount' => '15.00']
        )
            ->assertUnprocessable()
            ->assertJsonPath('success', false);

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $deliveryId,
            'status' => CustomDelivery::STATUS_EXPIRED,
        ]);

        $this->assertDatabaseHas('custom_delivery_quotations', [
            'quotation_id' => $quotationId,
            'status' => CustomDeliveryQuotation::STATUS_EXPIRED,
        ]);

        // Tiada quotation tambahan diterima.
        $this->assertDatabaseCount('custom_delivery_quotations', 1);
    }
}
