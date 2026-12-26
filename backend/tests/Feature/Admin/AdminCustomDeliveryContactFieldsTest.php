<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryContactFieldsTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(
        string $name,
        string $role = 'USER'
    ): Account {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $name,
            'phone' => '60'.random_int(100000000, 999999999),
            'email' => Str::uuid().'@example.com',
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(Account $account): string
    {
        $token = 'admin-contact-fields-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_admin_detail_returns_pickup_and_delivery_contact_fields(): void
    {
        $root = $this->createAccount(
            'Contact Fields Root',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Contact Fields Customer'
        );

        $pickupSnapshot = [
            'address' => 'Alamat Pickup Tuaran',
            'latitude' => 6.1750000,
            'longitude' => 116.2350000,
            'contact_name' => 'Nama Penerima Pickup',
            'phone' => '60123456789',
        ];

        $deliverySnapshot = [
            'address' => 'Alamat Drop Papar',
            'latitude' => 5.7333330,
            'longitude' => 115.9333330,
            'contact_name' => 'Nama Penerima Drop',
            'phone' => '60987654321',
        ];

        $delivery = CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => null,
            'assigned_runner_account_id' => null,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Ujian maklumat hubungan Admin',
            'pickup_location_snapshot' => $pickupSnapshot,
            'delivery_location_snapshot' => $deliverySnapshot,
            'status' => CustomDelivery::STATUS_OPEN,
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

            // Pickup snapshot
            ->assertJsonPath(
                'data.custom_delivery.locations.pickup.address',
                'Alamat Pickup Tuaran'
            )
            ->assertJsonPath(
                'data.custom_delivery.locations.pickup.latitude',
                6.175
            )
            ->assertJsonPath(
                'data.custom_delivery.locations.pickup.longitude',
                116.235
            )
            ->assertJsonPath(
                'data.custom_delivery.locations.pickup.contact_name',
                'Nama Penerima Pickup'
            )
            ->assertJsonPath(
                'data.custom_delivery.locations.pickup.phone',
                '60123456789'
            )

            // Delivery snapshot
            ->assertJsonPath(
                'data.custom_delivery.locations.delivery.address',
                'Alamat Drop Papar'
            )
            ->assertJsonPath(
                'data.custom_delivery.locations.delivery.latitude',
                5.733333
            )
            ->assertJsonPath(
                'data.custom_delivery.locations.delivery.longitude',
                115.933333
            )
            ->assertJsonPath(
                'data.custom_delivery.locations.delivery.contact_name',
                'Nama Penerima Drop'
            )
            ->assertJsonPath(
                'data.custom_delivery.locations.delivery.phone',
                '60987654321'
            );
    }
}
