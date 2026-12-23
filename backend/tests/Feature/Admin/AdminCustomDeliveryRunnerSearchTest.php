<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryRunnerSearchTest extends TestCase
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
        $token = 'custom-delivery-runner-search-'.Str::random(24);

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
        Account $runner
    ): CustomDelivery {
        return CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => null,
            'assigned_runner_account_id' => $runner->id,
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
            'status' => CustomDelivery::STATUS_ASSIGNED,
            'platform_fee_rate' => null,
            'platform_fee_amount' => null,
            'customer_total' => null,
        ]);
    }

    public function test_directory_searches_assigned_runner_name(): void
    {
        $root = $this->createAccount(
            'Runner Search Root',
            'runner-search-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Runner Search Customer',
            'runner-search-customer@example.com'
        );

        $matchingRunner = $this->createAccount(
            'Runner Nazim',
            'runner-nazim-search@example.com'
        );

        $otherRunner = $this->createAccount(
            'Runner Hud',
            'runner-hud-search@example.com'
        );

        $matchingDelivery = $this->createDelivery(
            $customer,
            $matchingRunner
        );

        $this->createDelivery(
            $customer,
            $otherRunner
        );

        $token = $this->authenticate($root);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries?search=Nazim'
        )
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $matchingDelivery->custom_delivery_id
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.runner.profile_name',
                'Runner Nazim'
            );
    }
}
