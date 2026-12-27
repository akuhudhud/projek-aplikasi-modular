<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryAccountStatusDetailTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(
        string $name,
        string $status = 'ACTIVE',
        string $role = 'USER'
    ): Account {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $name,
            'phone' => '60'.random_int(100000000, 999999999),
            'email' => Str::uuid().'@example.com',
            'password' => 'Password1',
            'role' => $role,
            'status' => $status,
        ]);
    }

    private function authenticate(Account $account): string
    {
        $token = 'admin-account-status-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_detail_returns_actual_status_for_all_related_accounts(): void
    {
        $root = $this->createAccount(
            'Status Audit Root',
            'ACTIVE',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Status Audit Customer',
            'ACTIVE'
        );

        $targetRunner = $this->createAccount(
            'Status Audit Target',
            'SUSPENDED'
        );

        $assignedRunner = $this->createAccount(
            'Status Audit Assigned',
            'ACTIVE'
        );

        $quotationRunner = $this->createAccount(
            'Status Audit Quotation',
            'DEACTIVATED'
        );

        $delivery = CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => $targetRunner->id,
            'assigned_runner_account_id' => $assignedRunner->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Ujian status akaun berkaitan',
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
            'status' => CustomDelivery::STATUS_ASSIGNED,
        ]);

        $quotation = CustomDeliveryQuotation::create([
            'quotation_id' => (string) Str::uuid(),
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'runner_account_id' => $quotationRunner->id,
            'amount' => '15.00',
            'currency' => 'MYR',
            'message' => 'Ujian status runner quotation',
            'status' => CustomDeliveryQuotation::STATUS_NOT_SELECTED,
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
                'data.custom_delivery.customer.account_status',
                'ACTIVE'
            )
            ->assertJsonPath(
                'data.custom_delivery.target_runner.account_status',
                'SUSPENDED'
            )
            ->assertJsonPath(
                'data.custom_delivery.assigned_runner.account_status',
                'ACTIVE'
            )
            ->assertJsonPath(
                'data.custom_delivery.quotations.0.runner.account_status',
                'DEACTIVATED'
            )
            ->assertJsonPath(
                'data.custom_delivery.quotations.0.quotation_id',
                $quotation->quotation_id
            );
    }
}
