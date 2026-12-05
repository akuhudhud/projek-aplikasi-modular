<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class CustomDeliveryCompletionProofAccessTest extends TestCase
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
        $token = 'proof-'.Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function createAndCompleteDelivery(
        string $customerToken,
        string $runnerToken
    ): string {
        $created = $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson('/api/custom-deliveries', [
            'description' => 'Ujian akses bukti penghantaran.',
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
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/start'
        )->assertOk();

        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/arrive-pickup',
            [
                'latitude' => 6.1751,
                'longitude' => 116.2351,
            ]
        )->assertOk();

        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/confirm-pickup'
        )->assertOk();

        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/arrive-drop',
            [
                'latitude' => 6.1801,
                'longitude' => 116.2401,
            ]
        )->assertOk();

        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->post(
            '/api/custom-deliveries/'.$deliveryId.'/complete',
            [
                'completion_proof' => UploadedFile::fake()->image(
                    'proof.jpg'
                ),
            ],
            ['Accept' => 'application/json']
        )
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_COMPLETED
            );

        return $deliveryId;
    }

    public function test_customer_can_view_completion_proof(): void
    {
        Storage::fake('local');

        $customer = $this->createAccount(
            'Proof Customer',
            'proof-customer@example.com'
        );

        $runner = $this->createRunner(
            'Proof Runner',
            'proof-runner@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        $deliveryId = $this->createAndCompleteDelivery(
            $customerToken,
            $runnerToken
        );

        $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->get(
            '/api/custom-deliveries/'.$deliveryId.'/completion-proof'
        )
            ->assertOk()
            ->assertHeader('Content-Type', 'image/jpeg')
            ->assertHeader(
                'Cache-Control',
                'max-age=0, no-store, private'
            );
    }

    public function test_assigned_runner_can_view_completion_proof(): void
    {
        Storage::fake('local');

        $customer = $this->createAccount(
            'Runner Proof Customer',
            'runner-proof-customer@example.com'
        );

        $runner = $this->createRunner(
            'Assigned Proof Runner',
            'assigned-proof-runner@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        $deliveryId = $this->createAndCompleteDelivery(
            $customerToken,
            $runnerToken
        );

        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->get(
            '/api/custom-deliveries/'.$deliveryId.'/completion-proof'
        )
            ->assertOk()
            ->assertHeader('Content-Type', 'image/jpeg');
    }

    public function test_unrelated_account_cannot_view_completion_proof(): void
    {
        Storage::fake('local');

        $customer = $this->createAccount(
            'Private Proof Customer',
            'private-proof-customer@example.com'
        );

        $runner = $this->createRunner(
            'Private Proof Runner',
            'private-proof-runner@example.com'
        );

        $unrelated = $this->createAccount(
            'Unrelated Account',
            'unrelated-proof@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);
        $unrelatedToken = $this->authenticate($unrelated);

        $deliveryId = $this->createAndCompleteDelivery(
            $customerToken,
            $runnerToken
        );

        $this->withHeader(
            'Authorization',
            'Bearer '.$unrelatedToken
        )->getJson(
            '/api/custom-deliveries/'.$deliveryId.'/completion-proof'
        )->assertNotFound();
    }
}
