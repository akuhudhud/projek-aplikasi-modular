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

class CustomDeliveryQuotationWithdrawalTest extends TestCase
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
        $token = 'withdraw-'.Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function createDelivery(string $token): string
    {
        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->postJson('/api/custom-deliveries', [
            'description' => 'Ujian penarikan quotation.',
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

        $response->assertCreated();

        return $response->json(
            'data.custom_delivery.custom_delivery_id'
        );
    }

    private function submitQuotation(
        string $deliveryId,
        string $token
    ): string {
        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            ['amount' => '10.00']
        );

        $response->assertCreated();

        return $response->json('data.quotation.quotation_id');
    }

    public function test_runner_can_withdraw_own_submitted_quotation(): void
    {
        $customer = $this->createAccount(
            'Withdraw Customer',
            'withdraw-customer@example.com'
        );

        $runner = $this->createRunner(
            'Withdraw Runner',
            'withdraw-runner@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        $deliveryId = $this->createDelivery($customerToken);

        $quotationId = $this->submitQuotation(
            $deliveryId,
            $runnerToken
        );

        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->deleteJson(
            '/api/custom-deliveries/'.$deliveryId
            .'/quotations/'.$quotationId
        )
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.quotation.status',
                CustomDeliveryQuotation::STATUS_WITHDRAWN
            );

        $this->assertDatabaseHas('custom_delivery_quotations', [
            'quotation_id' => $quotationId,
            'status' => CustomDeliveryQuotation::STATUS_WITHDRAWN,
        ]);

        $this->assertNotNull(
            CustomDeliveryQuotation::query()
                ->findOrFail($quotationId)
                ->withdrawn_at
        );
    }

    public function test_runner_cannot_withdraw_another_runners_quotation(): void
    {
        $customer = $this->createAccount(
            'Owner Customer',
            'owner-customer@example.com'
        );

        $ownerRunner = $this->createRunner(
            'Owner Runner',
            'owner-runner@example.com'
        );

        $otherRunner = $this->createRunner(
            'Other Runner',
            'other-runner@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $ownerToken = $this->authenticate($ownerRunner);
        $otherToken = $this->authenticate($otherRunner);

        $deliveryId = $this->createDelivery($customerToken);

        $quotationId = $this->submitQuotation(
            $deliveryId,
            $ownerToken
        );

        $this->withHeader(
            'Authorization',
            'Bearer '.$otherToken
        )->deleteJson(
            '/api/custom-deliveries/'.$deliveryId
            .'/quotations/'.$quotationId
        )->assertUnprocessable();

        $this->assertDatabaseHas('custom_delivery_quotations', [
            'quotation_id' => $quotationId,
            'runner_account_id' => $ownerRunner->id,
            'status' => CustomDeliveryQuotation::STATUS_SUBMITTED,
        ]);
    }

    public function test_accepted_quotation_cannot_be_withdrawn(): void
    {
        $customer = $this->createAccount(
            'Award Customer',
            'award-customer@example.com'
        );

        $runner = $this->createRunner(
            'Award Runner',
            'award-runner@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        $deliveryId = $this->createDelivery($customerToken);

        $quotationId = $this->submitQuotation(
            $deliveryId,
            $runnerToken
        );

        $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId
            .'/quotations/'.$quotationId.'/award',
            ['confirmed_fee_rate' => '20.0000']
        )->assertOk();

        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->deleteJson(
            '/api/custom-deliveries/'.$deliveryId
            .'/quotations/'.$quotationId
        )->assertUnprocessable();

        $this->assertDatabaseHas('custom_delivery_quotations', [
            'quotation_id' => $quotationId,
            'status' => CustomDeliveryQuotation::STATUS_ACCEPTED,
        ]);
    }
}
