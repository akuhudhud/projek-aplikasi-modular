<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryDateFilterTest extends TestCase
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
        $token = 'custom-delivery-date-'.Str::random(24);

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
        string $description,
        string $createdAt
    ): CustomDelivery {
        $delivery = CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => null,
            'assigned_runner_account_id' => null,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => $description,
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
        ]);

        // Tetapkan timestamp terus pada database supaya
        // Eloquent tidak menukarnya kepada masa semasa.
        DB::table('custom_deliveries')
            ->where(
                'custom_delivery_id',
                $delivery->custom_delivery_id
            )
            ->update([
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ]);

        return $delivery->fresh();
    }

    public function test_directory_filters_created_at_using_inclusive_date_range(): void
    {
        $root = $this->createAccount(
            'Date Filter Root',
            'date-filter-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Date Filter Customer',
            'date-filter-customer@example.com'
        );

        $beforeRange = $this->createDelivery(
            $customer,
            'Delivery Before Range',
            '2026-12-01 23:59:59'
        );

        $startBoundary = $this->createDelivery(
            $customer,
            'Delivery Start Boundary',
            '2026-12-02 00:00:00'
        );

        $insideRange = $this->createDelivery(
            $customer,
            'Delivery Inside Range',
            '2026-12-02 12:00:00'
        );

        $endBoundary = $this->createDelivery(
            $customer,
            'Delivery End Boundary',
            '2026-12-03 23:59:59'
        );

        $afterRange = $this->createDelivery(
            $customer,
            'Delivery After Range',
            '2026-12-04 00:00:00'
        );

        $token = $this->authenticate($root);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries?date_from=2026-12-02&date_to=2026-12-03'
        );

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 3)
            ->assertJsonCount(3, 'data.custom_deliveries');

        $returnedIds = collect(
            $response->json('data.custom_deliveries')
        )->pluck('custom_delivery_id')->all();

        $this->assertContains(
            $startBoundary->custom_delivery_id,
            $returnedIds
        );

        $this->assertContains(
            $insideRange->custom_delivery_id,
            $returnedIds
        );

        $this->assertContains(
            $endBoundary->custom_delivery_id,
            $returnedIds
        );

        $this->assertNotContains(
            $beforeRange->custom_delivery_id,
            $returnedIds
        );

        $this->assertNotContains(
            $afterRange->custom_delivery_id,
            $returnedIds
        );
    }

    public function test_directory_supports_date_from_without_date_to(): void
    {
        $root = $this->createAccount(
            'Date From Root',
            'date-from-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Date From Customer',
            'date-from-customer@example.com'
        );

        $this->createDelivery(
            $customer,
            'Older Delivery',
            '2026-12-01 10:00:00'
        );

        $newerDelivery = $this->createDelivery(
            $customer,
            'Newer Delivery',
            '2026-12-02 10:00:00'
        );

        $token = $this->authenticate($root);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries?date_from=2026-12-02'
        )
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $newerDelivery->custom_delivery_id
            );
    }

    public function test_directory_supports_date_to_without_date_from(): void
    {
        $root = $this->createAccount(
            'Date To Root',
            'date-to-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Date To Customer',
            'date-to-customer@example.com'
        );

        $olderDelivery = $this->createDelivery(
            $customer,
            'Older Delivery',
            '2026-12-01 10:00:00'
        );

        $this->createDelivery(
            $customer,
            'Newer Delivery',
            '2026-12-03 10:00:00'
        );

        $token = $this->authenticate($root);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries?date_to=2026-12-01'
        )
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $olderDelivery->custom_delivery_id
            );
    }

    public function test_directory_rejects_invalid_date_from_format(): void
    {
        $root = $this->createAccount(
            'Invalid Date From Root',
            'invalid-date-from-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $token = $this->authenticate($root);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries?date_from=02-12-2026'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['date_from']);
    }

    public function test_directory_rejects_invalid_date_to_format(): void
    {
        $root = $this->createAccount(
            'Invalid Date To Root',
            'invalid-date-to-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $token = $this->authenticate($root);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries?date_to=2026/12/02'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['date_to']);
    }

    public function test_directory_rejects_date_to_before_date_from(): void
    {
        $root = $this->createAccount(
            'Reversed Date Root',
            'reversed-date-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $token = $this->authenticate($root);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries?date_from=2026-12-03&date_to=2026-12-01'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['date_to']);
    }
}
