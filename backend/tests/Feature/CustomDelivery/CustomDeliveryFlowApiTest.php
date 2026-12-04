<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\Account;
use App\Models\CreditTransaction;
use App\Models\CreditWallet;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Models\Session;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class CustomDeliveryFlowApiTest extends TestCase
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
        string $email,
        string $credit = '50.00'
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
            'balance' => $credit,
        ]);

        return $runner->refresh();
    }

    private function authenticate(Account $account): string
    {
        $token = 'custom-delivery-'.Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function deliveryPayload(): array
    {
        return [
            'description' => 'Hantar barang ujian ke alamat penerima.',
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
        ];
    }

    private function createDelivery(
        Account $customer,
        string $token
    ): string {
        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->postJson(
            '/api/custom-deliveries',
            $this->deliveryPayload()
        );

        $response->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_OPEN
            );

        return $response->json(
            'data.custom_delivery.custom_delivery_id'
        );
    }

    public function test_customer_can_create_custom_delivery(): void
    {
        $customer = $this->createAccount(
            'Flow Customer',
            'flow-customer@example.com'
        );

        $token = $this->authenticate($customer);

        $deliveryId = $this->createDelivery($customer, $token);

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $deliveryId,
            'customer_account_id' => $customer->id,
            'status' => CustomDelivery::STATUS_OPEN,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
        ]);

        $this->assertDatabaseCount('custom_deliveries', 1);
    }

    public function test_customer_cannot_create_delivery_with_invalid_coordinates(): void
    {
        $customer = $this->createAccount(
            'Invalid Location Customer',
            'invalid-location@example.com'
        );

        $token = $this->authenticate($customer);

        $payload = $this->deliveryPayload();

        $payload['pickup_location_snapshot']['latitude'] = 999;

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/custom-deliveries', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'pickup_location_snapshot.latitude',
            ]);

        $this->assertDatabaseCount('custom_deliveries', 0);
    }

    public function test_runner_cannot_submit_quotation_without_positive_credit(): void
    {
        $customer = $this->createAccount(
            'No Credit Customer',
            'no-credit-customer@example.com'
        );

        $runner = $this->createRunner(
            'No Credit Runner',
            'no-credit-runner@example.com',
            '0.00'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        $deliveryId = $this->createDelivery(
            $customer,
            $customerToken
        );

        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            [
                'amount' => '10.00',
                'message' => 'Quotation ujian.',
            ]
        )->assertUnprocessable();

        $this->assertDatabaseCount(
            'custom_delivery_quotations',
            0
        );
    }

    public function test_complete_custom_delivery_flow_uses_one_record_and_debits_platform_fee(): void
    {
        Storage::fake('local');

        $customer = $this->createAccount(
            'Complete Flow Customer',
            'complete-flow-customer@example.com'
        );

        $runner = $this->createRunner(
            'Complete Flow Runner',
            'complete-flow-runner@example.com',
            '50.00'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        /*
         * 1. Customer creates Custom Delivery.
         */
        $deliveryId = $this->createDelivery(
            $customer,
            $customerToken
        );

        /*
         * 2. Runner submits quotation.
         */
        $quotationResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            [
                'amount' => '10.00',
                'message' => 'Kos penghantaran dan upah.',
            ]
        );

        $quotationResponse
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.quotation.amount',
                '10.00'
            );

        $quotationId = $quotationResponse->json(
            'data.quotation.quotation_id'
        );

        $this->assertDatabaseHas('custom_delivery_quotations', [
            'quotation_id' => $quotationId,
            'custom_delivery_id' => $deliveryId,
            'runner_account_id' => $runner->id,
            'status' => CustomDeliveryQuotation::STATUS_SUBMITTED,
        ]);

        /*
         * 3. Customer previews quotation.
         */
        $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->getJson(
            '/api/custom-deliveries/'.$deliveryId
            .'/quotations/'.$quotationId.'/preview'
        )
            ->assertOk()
            ->assertJsonPath(
                'data.price_breakdown.quotation_amount',
                '10.00'
            )
            ->assertJsonPath(
                'data.price_breakdown.platform_fee_rate',
                '20.0000'
            )
            ->assertJsonPath(
                'data.price_breakdown.platform_fee',
                '2.00'
            )
            ->assertJsonPath(
                'data.price_breakdown.customer_total',
                '12.00'
            );

        /*
         * 4. Customer awards quotation.
         */
        $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId
            .'/quotations/'.$quotationId.'/award',
            [
                'confirmed_fee_rate' => '20.0000',
            ]
        )
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.custom_delivery.custom_delivery_id',
                $deliveryId
            )
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_AWARDED
            );

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $deliveryId,
            'assigned_runner_account_id' => $runner->id,
            'winning_quotation_id' => $quotationId,
            'platform_fee_rate' => '20.0000',
            'platform_fee_amount' => '2.00',
            'customer_total' => '12.00',
            'status' => CustomDelivery::STATUS_AWARDED,
        ]);

        $this->assertDatabaseHas('custom_delivery_quotations', [
            'quotation_id' => $quotationId,
            'status' => CustomDeliveryQuotation::STATUS_ACCEPTED,
        ]);

        /*
         * 5. Runner starts task.
         */
        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/start'
        )
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.custom_delivery_id',
                $deliveryId
            )
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_TO_PICKUP
            );

        /*
         * 6. Runner arrives at Pickup.
         */
        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/arrive-pickup',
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

        /*
         * 7. Runner confirms item pickup.
         */
        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/confirm-pickup'
        )
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_TO_DROP
            );

        /*
         * 8. Runner arrives at Drop.
         */
        $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/arrive-drop',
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

        /*
         * 9. Runner completes task with proof image.
         */
        $completionResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->post(
            '/api/custom-deliveries/'.$deliveryId.'/complete',
            [
                'completion_proof' => UploadedFile::fake()->image(
                    'delivery-proof.jpg'
                ),
            ],
            [
                'Accept' => 'application/json',
            ]
        );

        $completionResponse
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.custom_delivery.custom_delivery_id',
                $deliveryId
            )
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_COMPLETED
            )
            ->assertJsonPath(
                'data.custom_delivery.fee_debit_status',
                CustomDelivery::FEE_DEBITED
            );

        /*
         * 10. Verify the same Custom Delivery record was used.
         */
        $this->assertDatabaseCount('custom_deliveries', 1);

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $deliveryId,
            'status' => CustomDelivery::STATUS_COMPLETED,
            'winning_quotation_id' => $quotationId,
            'assigned_runner_account_id' => $runner->id,
            'platform_fee_amount' => '2.00',
            'customer_total' => '12.00',
            'fee_debit_status' => CustomDelivery::FEE_DEBITED,
        ]);

        $delivery = CustomDelivery::query()
            ->findOrFail($deliveryId);

        $this->assertNotNull($delivery->started_at);
        $this->assertNotNull($delivery->pickup_arrived_at);
        $this->assertNotNull($delivery->picked_up_at);
        $this->assertNotNull($delivery->drop_arrived_at);
        $this->assertNotNull($delivery->completed_at);

        $this->assertNotEmpty(
            $delivery->completion_proof_path
        );

        Storage::disk('local')->assertExists(
            $delivery->completion_proof_path
        );

        /*
         * 11. Verify Platform Fee was deducted from Runner Credit.
         *
         * RM50.00 - RM2.00 = RM48.00
         */
        $wallet = CreditWallet::query()
            ->where('account_id', $runner->id)
            ->firstOrFail();

        $this->assertSame('48.00', $wallet->balance);

        $this->assertDatabaseHas('credit_transactions', [
            'account_id' => $runner->id,
            'type' => CreditTransaction::TYPE_PLATFORM_FEE_DEBIT,
            'direction' => CreditTransaction::DIRECTION_DEBIT,
            'amount' => '2.00',
            'balance_before' => '50.00',
            'balance_after' => '48.00',
            'reference_type' => 'CUSTOM_DELIVERY',
            'reference_id' => $deliveryId,
            'idempotency_key' => 'platform-fee:'.$deliveryId,
        ]);

        $this->assertDatabaseCount('credit_transactions', 1);
    }

    public function test_runner_cannot_complete_delivery_before_arriving_at_drop(): void
    {
        Storage::fake('local');

        $customer = $this->createAccount(
            'Early Complete Customer',
            'early-complete-customer@example.com'
        );

        $runner = $this->createRunner(
            'Early Complete Runner',
            'early-complete-runner@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);

        $deliveryId = $this->createDelivery(
            $customer,
            $customerToken
        );

        $quotationResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            [
                'amount' => '10.00',
            ]
        )->assertCreated();

        $quotationId = $quotationResponse->json(
            'data.quotation.quotation_id'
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
            '/api/custom-deliveries/'.$deliveryId.'/complete',
            [
                'completion_proof' => UploadedFile::fake()->image(
                    'early-proof.jpg'
                ),
            ]
        )->assertUnprocessable();

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $deliveryId,
            'status' => CustomDelivery::STATUS_TO_PICKUP,
            'fee_debit_status' => CustomDelivery::FEE_DEBIT_NOT_DUE,
        ]);

        $this->assertDatabaseCount('credit_transactions', 0);
    }

    public function test_another_runner_cannot_control_assigned_delivery(): void
    {
        $customer = $this->createAccount(
            'Assigned Customer',
            'assigned-customer@example.com'
        );

        $runner = $this->createRunner(
            'Assigned Runner',
            'assigned-runner@example.com'
        );

        $otherRunner = $this->createRunner(
            'Other Runner',
            'other-runner@example.com'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);
        $otherRunnerToken = $this->authenticate($otherRunner);

        $deliveryId = $this->createDelivery(
            $customer,
            $customerToken
        );

        $quotationResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$runnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/quotations',
            [
                'amount' => '10.00',
            ]
        )->assertCreated();

        $quotationId = $quotationResponse->json(
            'data.quotation.quotation_id'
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

        $this->withHeader(
            'Authorization',
            'Bearer '.$otherRunnerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId.'/start'
        )->assertUnprocessable();

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $deliveryId,
            'assigned_runner_account_id' => $runner->id,
            'status' => CustomDelivery::STATUS_AWARDED,
        ]);
    }
}
