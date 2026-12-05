<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\Account;
use App\Models\AccountPermission;
use App\Models\CustomDelivery;
use App\Models\Session;
use App\Services\CreditWalletService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CustomDeliveryAwardFeeSnapshotTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(
        string $name,
        string $email,
        string $role = 'USER'
    ): Account {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $name,
            'phone' => '60'.random_int(100000000, 999999999),
            'email' => $email,
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);
    }

    private function createRunner(): Account
    {
        $runner = $this->createAccount(
            'Snapshot Runner',
            'snapshot-runner@example.com'
        );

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
        $token = 'fee-snapshot-'.Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_award_requires_current_fee_confirmation_and_snapshots_fee(): void
    {
        $customer = $this->createAccount(
            'Snapshot Customer',
            'snapshot-customer@example.com'
        );

        $runner = $this->createRunner();

        $root = $this->createAccount(
            'Snapshot Root',
            'snapshot-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customerToken = $this->authenticate($customer);
        $runnerToken = $this->authenticate($runner);
        $rootToken = $this->authenticate($root);

        // Customer creates Custom Delivery.
        $createResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson('/api/custom-deliveries', [
            'description' => 'Ujian pengesahan snapshot Platform Fee.',
            'pickup_location_snapshot' => [
                'address' => 'Pickup Tuaran',
                'latitude' => 6.1750,
                'longitude' => 116.2350,
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop Tuaran',
                'latitude' => 6.1800,
                'longitude' => 116.2400,
            ],
        ]);

        $createResponse->assertCreated();

        $deliveryId = $createResponse->json(
            'data.custom_delivery.custom_delivery_id'
        );

        // Runner submits quotation RM10.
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

        $quotationResponse->assertCreated();

        $quotationId = $quotationResponse->json(
            'data.quotation.quotation_id'
        );

        // Customer previews the original 20% fee.
        $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->getJson(
            '/api/custom-deliveries/'.$deliveryId
            .'/quotations/'.$quotationId.'/preview'
        )
            ->assertOk()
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

        // Root Admin changes Platform Fee to 15%.
        $this->withHeader(
            'Authorization',
            'Bearer '.$rootToken
        )->putJson('/api/admin/platform-fee', [
            'fee_rate' => '15.0000',
            'reason' => 'Ujian perubahan kadar sebelum Award.',
        ])
            ->assertOk()
            ->assertJsonPath('data.fee_rate', '15.0000');

        // Award with the old confirmed rate must be rejected.
        $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId
            .'/quotations/'.$quotationId.'/award',
            [
                'confirmed_fee_rate' => '20.0000',
            ]
        )->assertUnprocessable();

        // Delivery must remain OPEN and unassigned.
        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $deliveryId,
            'status' => CustomDelivery::STATUS_OPEN,
            'assigned_runner_account_id' => null,
            'winning_quotation_id' => null,
            'platform_fee_rate' => null,
            'platform_fee_amount' => null,
            'customer_total' => null,
        ]);

        // Customer previews the updated 15% fee.
        $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->getJson(
            '/api/custom-deliveries/'.$deliveryId
            .'/quotations/'.$quotationId.'/preview'
        )
            ->assertOk()
            ->assertJsonPath(
                'data.price_breakdown.platform_fee_rate',
                '15.0000'
            )
            ->assertJsonPath(
                'data.price_breakdown.platform_fee',
                '1.50'
            )
            ->assertJsonPath(
                'data.price_breakdown.customer_total',
                '11.50'
            );

        // Customer confirms the updated rate and awards.
        $awardResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$customerToken
        )->postJson(
            '/api/custom-deliveries/'.$deliveryId
            .'/quotations/'.$quotationId.'/award',
            [
                'confirmed_fee_rate' => '15.0000',
            ]
        );

        $awardResponse
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.custom_delivery_id',
                $deliveryId
            )
            ->assertJsonPath(
                'data.custom_delivery.platform_fee_rate',
                '15.0000'
            )
            ->assertJsonPath(
                'data.custom_delivery.platform_fee_amount',
                '1.50'
            )
            ->assertJsonPath(
                'data.custom_delivery.customer_total',
                '11.50'
            );

        // Verify the snapshot is stored on the same record.
        $this->assertDatabaseCount('custom_deliveries', 1);

        $this->assertDatabaseHas('custom_deliveries', [
            'custom_delivery_id' => $deliveryId,
            'customer_account_id' => $customer->id,
            'assigned_runner_account_id' => $runner->id,
            'winning_quotation_id' => $quotationId,
            'status' => CustomDelivery::STATUS_AWARDED,
            'platform_fee_rate' => '15.0000',
            'platform_fee_amount' => '1.50',
            'customer_total' => '11.50',
        ]);
    }
}
