<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Models\Session;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryLifecycleDetailFieldsTest extends TestCase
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

    private function authenticate(Account $account): string
    {
        $token = 'lifecycle-detail-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function assertTimestampMatches(
        array $data,
        string $field,
        Carbon $expected
    ): void {
        $this->assertNotNull(
            $data[$field] ?? null,
            $field.' mesti dipulangkan.'
        );

        $this->assertTrue(
            Carbon::parse($data[$field])->equalTo($expected),
            $field.' tidak sepadan dengan rekod asal.'
        );
    }

    public function test_detail_returns_complete_delivery_lifecycle_data(): void
    {
        $root = $this->createAccount(
            'Lifecycle Root Admin',
            'lifecycle-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Lifecycle Customer',
            'lifecycle-customer@example.com'
        );

        $runner = $this->createAccount(
            'Lifecycle Runner',
            'lifecycle-runner@example.com'
        );

        $baseTime = now()->subDays(2)->startOfSecond();

        $timestamps = [
            'expires_at' => $baseTime->copy()->addHours(1),
            'awarded_at' => $baseTime->copy()->addHours(2),
            'assigned_at' => $baseTime->copy()->addHours(3),
            'started_at' => $baseTime->copy()->addHours(4),
            'pickup_arrived_at' => $baseTime->copy()->addHours(5),
            'picked_up_at' => $baseTime->copy()->addHours(6),
            'drop_arrived_at' => $baseTime->copy()->addHours(7),
            'completed_at' => $baseTime->copy()->addHours(8),
        ];

        $pickupSnapshot = [
            'address' => 'Jalan Tuaran, Sabah',
            'latitude' => 6.166667,
            'longitude' => 116.233333,
        ];

        $deliverySnapshot = [
            'address' => 'Papar, Sabah',
            'latitude' => 5.733333,
            'longitude' => 115.933333,
        ];

        $delivery = CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => $runner->id,
            'assigned_runner_account_id' => $runner->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Ujian lengkap lifecycle Custom Delivery',
            'pickup_location_snapshot' => $pickupSnapshot,
            'delivery_location_snapshot' => $deliverySnapshot,
            'status' => CustomDelivery::STATUS_COMPLETED,
            'expires_at' => $timestamps['expires_at'],
            'awarded_at' => $timestamps['awarded_at'],
            'assigned_at' => $timestamps['assigned_at'],
            'started_at' => $timestamps['started_at'],
            'pickup_arrived_at' => $timestamps['pickup_arrived_at'],
            'picked_up_at' => $timestamps['picked_up_at'],
            'drop_arrived_at' => $timestamps['drop_arrived_at'],
            'completed_at' => $timestamps['completed_at'],
            'completion_proof_path' => 'completion-proofs/test-proof.jpg',
            'platform_fee_rate' => '20.0000',
            'platform_fee_amount' => '2.00',
            'customer_total' => '12.00',
        ]);

        $quotation = CustomDeliveryQuotation::create([
            'quotation_id' => (string) Str::uuid(),
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'runner_account_id' => $runner->id,
            'amount' => '10.00',
            'currency' => 'MYR',
            'message' => 'Saya menerima tugasan ini.',
            'status' => CustomDeliveryQuotation::STATUS_ACCEPTED,
            'expires_at' => $timestamps['expires_at'],
            'accepted_at' => $timestamps['awarded_at'],
        ]);

        $delivery->update([
            'winning_quotation_id' => $quotation->quotation_id,
        ]);

        $token = $this->authenticate($root);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries/'.$delivery->custom_delivery_id
        );

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.custom_delivery.custom_delivery_id',
                $delivery->custom_delivery_id
            )
            ->assertJsonPath(
                'data.custom_delivery.status',
                CustomDelivery::STATUS_COMPLETED
            )
            ->assertJsonPath(
                'data.custom_delivery.description',
                'Ujian lengkap lifecycle Custom Delivery'
            )
            ->assertJsonPath(
                'data.custom_delivery.target_runner.profile_name',
                'Lifecycle Runner'
            )
            ->assertJsonPath(
                'data.custom_delivery.assigned_runner.profile_name',
                'Lifecycle Runner'
            )
            ->assertJsonPath(
                'data.custom_delivery.winning_quotation_id',
                $quotation->quotation_id
            )
            ->assertJsonPath(
                'data.custom_delivery.locations.pickup',
                $pickupSnapshot
            )
            ->assertJsonPath(
                'data.custom_delivery.locations.delivery',
                $deliverySnapshot
            )
            ->assertJsonPath(
                'data.custom_delivery.has_completion_proof',
                true
            )
            ->assertJsonPath(
                'data.custom_delivery.platform_fee.rate',
                '20.0000'
            )
            ->assertJsonPath(
                'data.custom_delivery.platform_fee.amount',
                '2.00'
            )
            ->assertJsonPath(
                'data.custom_delivery.customer_total',
                '12.00'
            );

        $data = $response->json('data.custom_delivery');

        foreach ($timestamps as $field => $expected) {
            $this->assertTimestampMatches(
                $data,
                $field,
                $expected
            );
        }

        $this->assertSame(
            $customer->id,
            $data['customer']['account_id']
        );

        $this->assertSame(
            $runner->id,
            $data['target_runner']['account_id']
        );

        $this->assertSame(
            $runner->id,
            $data['assigned_runner']['account_id']
        );

        $this->assertSame(
            $quotation->quotation_id,
            $data['quotations'][0]['quotation_id']
        );
    }

    public function test_detail_reports_no_completion_proof_when_path_is_empty(): void
    {
        $root = $this->createAccount(
            'Lifecycle Proof Root',
            'lifecycle-proof-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Lifecycle Proof Customer',
            'lifecycle-proof-customer@example.com'
        );

        $delivery = CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => null,
            'assigned_runner_account_id' => null,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Ujian tanpa bukti penyelesaian',
            'pickup_location_snapshot' => [
                'address' => 'Pickup',
                'latitude' => 6.1,
                'longitude' => 116.1,
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop',
                'latitude' => 6.2,
                'longitude' => 116.2,
            ],
            'status' => CustomDelivery::STATUS_OPEN,
            'completion_proof_path' => null,
            'platform_fee_rate' => null,
            'platform_fee_amount' => null,
            'customer_total' => null,
        ]);

        $token = $this->authenticate($root);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries/'.$delivery->custom_delivery_id
        )
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.has_completion_proof',
                false
            );
    }
}
