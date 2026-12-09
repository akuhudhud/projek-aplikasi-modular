<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\AccountPermission;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryApiTest extends TestCase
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
        $token = 'custom-delivery-admin-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function grantPermission(
        Account $account,
        string $permission
    ): void {
        AccountPermission::create([
            'account_id' => $account->id,
            'permission_key' => $permission,
        ]);
    }

    private function createDelivery(
        Account $customer,
        ?Account $runner = null,
        array $overrides = []
    ): CustomDelivery {
        return CustomDelivery::create(array_merge([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => null,
            'assigned_runner_account_id' => $runner?->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Penghantaran barang ujian',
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
            'fee_debit_status' => CustomDelivery::FEE_DEBIT_NOT_DUE,
        ], $overrides));
    }

    private function createQuotation(
        CustomDelivery $delivery,
        Account $runner,
        array $overrides = []
    ): CustomDeliveryQuotation {
        return CustomDeliveryQuotation::create(array_merge([
            'quotation_id' => (string) Str::uuid(),
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'runner_account_id' => $runner->id,
            'amount' => '10.00',
            'currency' => 'MYR',
            'message' => 'Quotation ujian',
            'status' => CustomDeliveryQuotation::STATUS_SUBMITTED,
        ], $overrides));
    }

    public function test_custom_delivery_directory_requires_authentication(): void
    {
        $this->getJson('/api/admin/custom-deliveries')
            ->assertUnauthorized();
    }

    public function test_custom_delivery_detail_requires_authentication(): void
    {
        $this->getJson(
            '/api/admin/custom-deliveries/'.Str::uuid()
        )->assertUnauthorized();
    }

    public function test_root_admin_can_view_custom_delivery_directory(): void
    {
        $root = $this->createAccount(
            'Root Custom Delivery',
            'custom-delivery-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Customer Directory',
            'custom-delivery-customer@example.com'
        );

        $runner = $this->createAccount(
            'Runner Directory',
            'custom-delivery-runner@example.com'
        );

        $delivery = $this->createDelivery($customer, $runner);

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/custom-deliveries')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $delivery->custom_delivery_id
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.customer.profile_name',
                'Customer Directory'
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.runner.profile_name',
                'Runner Directory'
            );
    }

    public function test_super_admin_with_permission_can_view_directory(): void
    {
        $admin = $this->createAccount(
            'Custom Delivery Admin',
            'custom-delivery-admin@example.com',
            'SUPER_ADMIN'
        );

        $this->grantPermission(
            $admin,
            'custom_deliveries.view'
        );

        $customer = $this->createAccount(
            'Permission Customer',
            'custom-delivery-permission-customer@example.com'
        );

        $delivery = $this->createDelivery($customer);

        $token = $this->authenticate($admin);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/custom-deliveries')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonFragment([
                'custom_delivery_id' => $delivery->custom_delivery_id,
            ]);
    }

    public function test_super_admin_without_permission_cannot_view_directory(): void
    {
        $admin = $this->createAccount(
            'Restricted Custom Delivery Admin',
            'custom-delivery-restricted@example.com',
            'SUPER_ADMIN'
        );

        $token = $this->authenticate($admin);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/custom-deliveries')
            ->assertForbidden();
    }

    public function test_regular_user_cannot_view_directory(): void
    {
        $user = $this->createAccount(
            'Regular Custom Delivery User',
            'custom-delivery-user@example.com'
        );

        $token = $this->authenticate($user);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/custom-deliveries')
            ->assertForbidden();
    }

    public function test_root_admin_can_view_custom_delivery_detail(): void
    {
        $root = $this->createAccount(
            'Root Detail Admin',
            'custom-delivery-detail-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Detail Customer',
            'custom-delivery-detail-customer@example.com'
        );

        $runner = $this->createAccount(
            'Detail Runner',
            'custom-delivery-detail-runner@example.com'
        );

        $delivery = $this->createDelivery($customer, $runner, [
            'status' => CustomDelivery::STATUS_COMPLETED,
            'platform_fee_rate' => '20.0000',
            'platform_fee_amount' => '2.00',
            'customer_total' => '12.00',
            'fee_debit_status' => CustomDelivery::FEE_DEBITED,
            'fee_debited_at' => now(),
            'completed_at' => now(),
        ]);

        $quotation = $this->createQuotation(
            $delivery,
            $runner,
            [
                'amount' => '10.00',
                'status' => CustomDeliveryQuotation::STATUS_ACCEPTED,
                'accepted_at' => now(),
            ]
        );

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson(
                '/api/admin/custom-deliveries/'.$delivery->custom_delivery_id
            )
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.custom_delivery.custom_delivery_id',
                $delivery->custom_delivery_id
            )
            ->assertJsonPath(
                'data.custom_delivery.customer.profile_name',
                'Detail Customer'
            )
            ->assertJsonPath(
                'data.custom_delivery.assigned_runner.profile_name',
                'Detail Runner'
            )
            ->assertJsonPath(
                'data.custom_delivery.quotations.0.quotation_id',
                $quotation->quotation_id
            )
            ->assertJsonPath(
                'data.custom_delivery.platform_fee.amount',
                '2.00'
            )
            ->assertJsonPath(
                'data.custom_delivery.customer_total',
                '12.00'
            )
            ->assertJsonPath(
                'data.custom_delivery.platform_fee.debit_status',
                CustomDelivery::FEE_DEBITED
            );
    }

    public function test_super_admin_with_permission_can_view_detail(): void
    {
        $admin = $this->createAccount(
            'Detail Permission Admin',
            'custom-delivery-detail-permission@example.com',
            'SUPER_ADMIN'
        );

        $this->grantPermission(
            $admin,
            'custom_deliveries.view'
        );

        $customer = $this->createAccount(
            'Detail Permission Customer',
            'custom-delivery-detail-permission-customer@example.com'
        );

        $delivery = $this->createDelivery($customer);

        $token = $this->authenticate($admin);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson(
                '/api/admin/custom-deliveries/'.$delivery->custom_delivery_id
            )
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.custom_delivery_id',
                $delivery->custom_delivery_id
            );
    }

    public function test_super_admin_without_permission_cannot_view_detail(): void
    {
        $admin = $this->createAccount(
            'Restricted Detail Admin',
            'custom-delivery-detail-restricted@example.com',
            'SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Restricted Detail Customer',
            'custom-delivery-detail-restricted-customer@example.com'
        );

        $delivery = $this->createDelivery($customer);

        $token = $this->authenticate($admin);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson(
                '/api/admin/custom-deliveries/'.$delivery->custom_delivery_id
            )
            ->assertForbidden();
    }

    public function test_directory_filters_by_status(): void
    {
        $root = $this->createAccount(
            'Status Filter Root',
            'custom-delivery-status-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Status Filter Customer',
            'custom-delivery-status-customer@example.com'
        );

        $openDelivery = $this->createDelivery($customer);

        $this->createDelivery($customer, null, [
            'status' => CustomDelivery::STATUS_COMPLETED,
        ]);

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/custom-deliveries?status=OPEN')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $openDelivery->custom_delivery_id
            );
    }

    public function test_directory_filters_by_fee_debit_status(): void
    {
        $root = $this->createAccount(
            'Fee Filter Root',
            'custom-delivery-fee-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Fee Filter Customer',
            'custom-delivery-fee-customer@example.com'
        );

        $debitedDelivery = $this->createDelivery($customer, null, [
            'status' => CustomDelivery::STATUS_COMPLETED,
            'fee_debit_status' => CustomDelivery::FEE_DEBITED,
            'fee_debited_at' => now(),
        ]);

        $this->createDelivery($customer, null, [
            'fee_debit_status' => CustomDelivery::FEE_DEBIT_NOT_DUE,
        ]);

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson(
                '/api/admin/custom-deliveries?fee_debit_status=DEBITED'
            )
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $debitedDelivery->custom_delivery_id
            );
    }

    public function test_directory_rejects_pending_fee_debit_status_filter(): void
    {
        $root = $this->createAccount(
            'Pending Fee Filter Root',
            'custom-delivery-pending-fee-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson(
                '/api/admin/custom-deliveries?fee_debit_status=PENDING'
            )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['fee_debit_status']);
    }

    public function test_directory_searches_customer_name(): void
    {
        $root = $this->createAccount(
            'Search Root',
            'custom-delivery-search-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $matchingCustomer = $this->createAccount(
            'Nazim Search Customer',
            'custom-delivery-search-nazim@example.com'
        );

        $otherCustomer = $this->createAccount(
            'Other Search Customer',
            'custom-delivery-search-other@example.com'
        );

        $matchingDelivery = $this->createDelivery($matchingCustomer);

        $this->createDelivery($otherCustomer);

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/custom-deliveries?search=Nazim')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $matchingDelivery->custom_delivery_id
            );
    }

    public function test_directory_uses_server_side_pagination(): void
    {
        $root = $this->createAccount(
            'Pagination Root',
            'custom-delivery-pagination-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Pagination Customer',
            'custom-delivery-pagination-customer@example.com'
        );

        for ($index = 1; $index <= 12; $index++) {
            $this->createDelivery($customer, null, [
                'description' => 'Pagination Delivery '.$index,
            ]);
        }

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/custom-deliveries?per_page=5&page=2')
            ->assertOk()
            ->assertJsonPath('data.pagination.current_page', 2)
            ->assertJsonPath('data.pagination.per_page', 5)
            ->assertJsonPath('data.pagination.total', 12)
            ->assertJsonCount(5, 'data.custom_deliveries');
    }

    public function test_directory_rejects_invalid_status_filter(): void
    {
        $root = $this->createAccount(
            'Invalid Filter Root',
            'custom-delivery-invalid-filter-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/custom-deliveries?status=INVALID')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['status']);
    }

    public function test_directory_rejects_per_page_above_limit(): void
    {
        $root = $this->createAccount(
            'Page Limit Root',
            'custom-delivery-page-limit-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/custom-deliveries?per_page=101')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['per_page']);
    }

    public function test_detail_returns_not_found_for_unknown_delivery(): void
    {
        $root = $this->createAccount(
            'Not Found Root',
            'custom-delivery-not-found-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson(
                '/api/admin/custom-deliveries/'.Str::uuid()
            )
            ->assertNotFound()
            ->assertJsonPath('success', false);
    }
}
