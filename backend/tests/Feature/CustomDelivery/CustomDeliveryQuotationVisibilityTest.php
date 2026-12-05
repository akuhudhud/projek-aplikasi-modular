<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\Account;
use App\Models\Session;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CustomDeliveryQuotationVisibilityTest extends TestCase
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

    private function createRunner(
        string $name,
        string $email
    ): Account {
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
        $token = 'quotation-visibility-'.Str::random(32);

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
            'description' => 'Ujian privasi quotation.',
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
        string $token,
        string $message
    ): string {
        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            [
                'amount' => '10.00',
                'message' => $message,
            ]
        );

        $response->assertCreated();

        return $response->json(
            'data.quotation.quotation_id'
        );
    }

    public function test_customer_can_see_all_runner_quotations(): void
    {
        $customer = $this->createAccount(
            'Visibility Customer',
            'visibility-customer@example.com'
        );

        $runnerOne = $this->createRunner(
            'Visibility Runner One',
            'visibility-runner-one@example.com'
        );

        $runnerTwo = $this->createRunner(
            'Visibility Runner Two',
            'visibility-runner-two@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerOneToken = $this->authenticate($runnerOne);
        $runnerTwoToken = $this->authenticate($runnerTwo);

        $deliveryId = $this->createDelivery($customerToken);

        $quotationOneId = $this->submitQuotation(
            $deliveryId,
            $runnerOneToken,
            'Quotation daripada Runner One.'
        );

        $quotationTwoId = $this->submitQuotation(
            $deliveryId,
            $runnerTwoToken,
            'Quotation daripada Runner Two.'
        );

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->getJson(
            '/api/custom-deliveries/'.$deliveryId
        );

        $response->assertOk()
            ->assertJsonCount(2, 'data.quotations');

        $visibleIds = collect(
            $response->json('data.quotations')
        )->pluck('quotation_id')->all();

        $this->assertEqualsCanonicalizing(
            [$quotationOneId, $quotationTwoId],
            $visibleIds
        );
    }

    public function test_runner_can_only_see_own_quotation(): void
    {
        $customer = $this->createAccount(
            'Runner Privacy Customer',
            'runner-privacy-customer@example.com'
        );

        $runnerOne = $this->createRunner(
            'Private Runner One',
            'private-runner-one@example.com'
        );

        $runnerTwo = $this->createRunner(
            'Private Runner Two',
            'private-runner-two@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerOneToken = $this->authenticate($runnerOne);
        $runnerTwoToken = $this->authenticate($runnerTwo);

        $deliveryId = $this->createDelivery($customerToken);

        $quotationOneId = $this->submitQuotation(
            $deliveryId,
            $runnerOneToken,
            'Rahsia quotation Runner One.'
        );

        $quotationTwoId = $this->submitQuotation(
            $deliveryId,
            $runnerTwoToken,
            'Rahsia quotation Runner Two.'
        );

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerOneToken
        )->getJson(
            '/api/custom-deliveries/'.$deliveryId
        );

        $response->assertOk()
            ->assertJsonCount(1, 'data.quotations');

        $visibleIds = collect(
            $response->json('data.quotations')
        )->pluck('quotation_id')->all();

        $this->assertSame(
            [$quotationOneId],
            $visibleIds
        );

        $response->assertJsonMissing([
            'quotation_id' => $quotationTwoId,
        ]);

        $response->assertJsonMissing([
            'message' => 'Rahsia quotation Runner Two.',
        ]);
    }

    public function test_runner_without_quotation_cannot_see_other_runners_quotations(): void
    {
        $customer = $this->createAccount(
            'No Quotation Customer',
            'no-quotation-customer@example.com'
        );

        $runnerOne = $this->createRunner(
            'Submitting Runner',
            'submitting-runner@example.com'
        );

        $runnerTwo = $this->createRunner(
            'Viewing Runner',
            'viewing-runner@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerOneToken = $this->authenticate($runnerOne);
        $runnerTwoToken = $this->authenticate($runnerTwo);

        $deliveryId = $this->createDelivery($customerToken);

        $this->submitQuotation(
            $deliveryId,
            $runnerOneToken,
            'Quotation private.'
        );

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerTwoToken
        )->getJson(
            '/api/custom-deliveries/'.$deliveryId
        );

        $response->assertOk()
            ->assertJsonCount(0, 'data.quotations');
    }
}
