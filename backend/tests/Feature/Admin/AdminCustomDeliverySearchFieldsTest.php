<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliverySearchFieldsTest extends TestCase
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
        $token = 'custom-delivery-search-fields-'.Str::random(24);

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
        ?string $deliveryId = null
    ): CustomDelivery {
        return CustomDelivery::create([
            'custom_delivery_id' => $deliveryId ?? (string) Str::uuid(),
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
    }

    public function test_directory_searches_custom_delivery_id(): void
    {
        $root = $this->createAccount(
            'Search ID Root',
            'search-id-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Search ID Customer',
            'search-id-customer@example.com'
        );

        $matchingId = 'CD-2026-NAZIM-001';

        $matchingDelivery = $this->createDelivery(
            $customer,
            'Penghantaran biasa',
            $matchingId
        );

        $this->createDelivery(
            $customer,
            'Penghantaran lain',
            'CD-2026-HUD-002'
        );

        $token = $this->authenticate($root);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries?search=NAZIM-001'
        )
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $matchingDelivery->custom_delivery_id
            );
    }

    public function test_directory_searches_delivery_description(): void
    {
        $root = $this->createAccount(
            'Search Description Root',
            'search-description-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Search Description Customer',
            'search-description-customer@example.com'
        );

        $matchingDelivery = $this->createDelivery(
            $customer,
            'Penghantaran dokumen penting ke pejabat'
        );

        $this->createDelivery(
            $customer,
            'Penghantaran makanan ke rumah'
        );

        $token = $this->authenticate($root);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries?search=dokumen penting'
        )
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $matchingDelivery->custom_delivery_id
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.description',
                'Penghantaran dokumen penting ke pejabat'
            );
    }
}
