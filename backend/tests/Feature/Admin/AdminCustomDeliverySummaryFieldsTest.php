<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Models\Session;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliverySummaryFieldsTest extends TestCase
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
        $token = 'delivery-summary-'.Str::random(24);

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
        ?Account $targetRunner = null,
        ?Account $assignedRunner = null,
        array $overrides = []
    ): CustomDelivery {
        return CustomDelivery::create(array_merge([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => $targetRunner?->id,
            'assigned_runner_account_id' => $assignedRunner?->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Ujian directory summary',
            'pickup_location_snapshot' => [
                'address' => 'Lokasi Pickup',
                'latitude' => 6.1,
                'longitude' => 116.1,
            ],
            'delivery_location_snapshot' => [
                'address' => 'Lokasi Drop',
                'latitude' => 6.2,
                'longitude' => 116.2,
            ],
            'status' => CustomDelivery::STATUS_OPEN,
            'platform_fee_rate' => null,
            'platform_fee_amount' => null,
            'customer_total' => null,
        ], $overrides));
    }

    private function createQuotation(
        CustomDelivery $delivery,
        Account $runner
    ): CustomDeliveryQuotation {
        return CustomDeliveryQuotation::create([
            'quotation_id' => (string) Str::uuid(),
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'runner_account_id' => $runner->id,
            'amount' => '10.00',
            'currency' => 'MYR',
            'message' => 'Quotation summary test',
            'status' => CustomDeliveryQuotation::STATUS_ACCEPTED,
        ]);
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

    public function test_directory_returns_complete_summary_fields_and_assigned_runner(): void
    {
        $root = $this->createAccount(
            'Summary Root Admin',
            'summary-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Summary Customer',
            'summary-customer@example.com'
        );

        $targetRunner = $this->createAccount(
            'Target Runner',
            'summary-target-runner@example.com'
        );

        $assignedRunner = $this->createAccount(
            'Assigned Runner',
            'summary-assigned-runner@example.com'
        );

        $baseTime = Carbon::parse('2026-12-20 08:00:00');

        $timestamps = [
            'expires_at' => $baseTime->copy()->addHours(1),
            'awarded_at' => $baseTime->copy()->addHours(2),
            'completed_at' => $baseTime->copy()->addHours(8),
            'cancelled_at' => $baseTime->copy()->addHours(9),
            'created_at' => $baseTime->copy(),
            'updated_at' => $baseTime->copy()->addHours(10),
        ];

        $delivery = $this->createDelivery(
            $customer,
            $targetRunner,
            $assignedRunner,
            [
                'description' => 'Penghantaran summary lengkap',
                'status' => CustomDelivery::STATUS_COMPLETED,
                'platform_fee_rate' => '20.0000',
                'platform_fee_amount' => '2.00',
                'customer_total' => '12.00',
            ]
        );

        $quotation = $this->createQuotation(
            $delivery,
            $assignedRunner
        );

        $delivery->update([
            'winning_quotation_id' => $quotation->quotation_id,
        ]);

        DB::table('custom_deliveries')
            ->where('custom_delivery_id', $delivery->custom_delivery_id)
            ->update([
                'expires_at' => $timestamps['expires_at'],
                'awarded_at' => $timestamps['awarded_at'],
                'completed_at' => $timestamps['completed_at'],
                'cancelled_at' => $timestamps['cancelled_at'],
                'created_at' => $timestamps['created_at'],
                'updated_at' => $timestamps['updated_at'],
            ]);

        $token = $this->authenticate($root);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/custom-deliveries');

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $delivery->custom_delivery_id
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.description',
                'Penghantaran summary lengkap'
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.status',
                CustomDelivery::STATUS_COMPLETED
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.customer.account_id',
                $customer->id
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.customer.profile_name',
                'Summary Customer'
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.customer.phone',
                $customer->phone
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.runner.account_id',
                $assignedRunner->id
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.runner.profile_name',
                'Assigned Runner'
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.runner.phone',
                $assignedRunner->phone
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.quotations_count',
                1
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.customer_total',
                '12.00'
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.platform_fee_amount',
                '2.00'
            );

        $summary = $response->json('data.custom_deliveries.0');

        $this->assertArrayNotHasKey('email', $summary['customer']);
        $this->assertArrayNotHasKey('email', $summary['runner']);

        $this->assertNotSame(
            $targetRunner->id,
            $summary['runner']['account_id'],
            'Directory summary mesti menggunakan assigned runner, bukan target runner.'
        );

        foreach ($timestamps as $field => $expected) {
            $this->assertTimestampMatches(
                $summary,
                $field,
                $expected
            );
        }
    }

    public function test_directory_returns_null_summary_fields_for_open_delivery_without_runner(): void
    {
        $root = $this->createAccount(
            'Open Summary Root',
            'open-summary-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Open Summary Customer',
            'open-summary-customer@example.com'
        );

        $delivery = $this->createDelivery($customer);

        $token = $this->authenticate($root);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/custom-deliveries');

        $response
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $delivery->custom_delivery_id
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.status',
                CustomDelivery::STATUS_OPEN
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.customer.account_id',
                $customer->id
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.runner',
                null
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.quotations_count',
                0
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.customer_total',
                null
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.platform_fee_amount',
                null
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.expires_at',
                null
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.awarded_at',
                null
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.completed_at',
                null
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.cancelled_at',
                null
            );
    }
}
