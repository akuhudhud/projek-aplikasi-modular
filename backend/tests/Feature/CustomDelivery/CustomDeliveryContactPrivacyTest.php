<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\Account;
use App\Models\Session;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CustomDeliveryContactPrivacyTest extends TestCase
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
        $token = 'contact-privacy-'.Str::random(32);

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
            'description' => 'Ujian privasi maklumat hubungan.',
            'pickup_location_snapshot' => [
                'address' => 'Pickup Tuaran',
                'latitude' => 6.1750,
                'longitude' => 116.2350,
                'contact_name' => 'Pickup Private Name',
                'phone' => '60111111111',
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop Tuaran',
                'latitude' => 6.1800,
                'longitude' => 116.2400,
                'contact_name' => 'Drop Private Name',
                'phone' => '60222222222',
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
            [
                'amount' => '10.00',
                'message' => 'Quotation ujian.',
            ]
        );

        $response->assertCreated();

        return $response->json('data.quotation.quotation_id');
    }

    private function assertContactDetailsHidden($response): void
    {
        $response->assertJsonMissing([
            'contact_name' => 'Pickup Private Name',
        ]);

        $response->assertJsonMissing([
            'contact_name' => 'Drop Private Name',
        ]);

        $response->assertJsonMissing([
            'phone' => '60111111111',
        ]);

        $response->assertJsonMissing([
            'phone' => '60222222222',
        ]);
    }

    public function test_customer_can_view_pickup_and_drop_contact_details(): void
    {
        $customer = $this->createAccount(
            'Contact Customer',
            'contact-customer@example.com'
        );

        $token = $this->authenticate($customer);
        $deliveryId = $this->createDelivery($token);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/custom-deliveries/'.$deliveryId
        );

        $response->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.pickup_location_snapshot.contact_name',
                'Pickup Private Name'
            )
            ->assertJsonPath(
                'data.custom_delivery.pickup_location_snapshot.phone',
                '60111111111'
            )
            ->assertJsonPath(
                'data.custom_delivery.delivery_location_snapshot.contact_name',
                'Drop Private Name'
            )
            ->assertJsonPath(
                'data.custom_delivery.delivery_location_snapshot.phone',
                '60222222222'
            );
    }

    public function test_unassigned_runner_cannot_view_contact_details_in_task_detail(): void
    {
        $customer = $this->createAccount(
            'Open Contact Customer',
            'open-contact-customer@example.com'
        );

        $runner = $this->createRunner(
            'Open Contact Runner',
            'open-contact-runner@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        $deliveryId = $this->createDelivery($customerToken);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->getJson(
            '/api/custom-deliveries/'.$deliveryId
        );

        $response->assertOk();

        $this->assertContactDetailsHidden($response);

        $response->assertJsonPath(
            'data.custom_delivery.pickup_location_snapshot.address',
            'Pickup Tuaran'
        );
    }

    public function test_unassigned_runner_cannot_view_contact_details_in_available_task_list(): void
    {
        $customer = $this->createAccount(
            'List Contact Customer',
            'list-contact-customer@example.com'
        );

        $runner = $this->createRunner(
            'List Contact Runner',
            'list-contact-runner@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        $this->createDelivery($customerToken);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->getJson(
            '/api/custom-deliveries?view=available'
        );

        $response->assertOk()
            ->assertJsonCount(1, 'data.custom_deliveries');

        $this->assertContactDetailsHidden($response);
    }

    public function test_assigned_runner_can_view_contact_details_after_award(): void
    {
        $customer = $this->createAccount(
            'Award Contact Customer',
            'award-contact-customer@example.com'
        );

        $runner = $this->createRunner(
            'Award Contact Runner',
            'award-contact-runner@example.com'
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
            [
                'confirmed_fee_rate' => '20.0000',
            ]
        )->assertOk();

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->getJson(
            '/api/custom-deliveries/'.$deliveryId
        );

        $response->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.pickup_location_snapshot.contact_name',
                'Pickup Private Name'
            )
            ->assertJsonPath(
                'data.custom_delivery.pickup_location_snapshot.phone',
                '60111111111'
            )
            ->assertJsonPath(
                'data.custom_delivery.delivery_location_snapshot.contact_name',
                'Drop Private Name'
            )
            ->assertJsonPath(
                'data.custom_delivery.delivery_location_snapshot.phone',
                '60222222222'
            );
    }
}
