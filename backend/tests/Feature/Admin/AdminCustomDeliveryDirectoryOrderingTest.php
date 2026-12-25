<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryDirectoryOrderingTest extends TestCase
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
        $token = 'directory-ordering-'.Str::random(24);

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
        string $deliveryId,
        string $description
    ): CustomDelivery {
        return CustomDelivery::create([
            'custom_delivery_id' => $deliveryId,
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => null,
            'assigned_runner_account_id' => null,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => $description,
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
        ]);
    }

    public function test_directory_orders_newest_first_and_uses_delivery_id_as_tiebreaker(): void
    {
        $admin = $this->createAccount(
            'Directory Ordering Root',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Directory Ordering Customer'
        );

        $olderId = '00000000-0000-4000-8000-000000000001';
        $tieHigherId = '00000000-0000-4000-8000-000000000003';
        $tieLowerId = '00000000-0000-4000-8000-000000000002';
        $newestId = '00000000-0000-4000-8000-000000000004';

        $older = $this->createDelivery(
            $customer,
            $olderId,
            'Older delivery'
        );

        $tieHigher = $this->createDelivery(
            $customer,
            $tieHigherId,
            'Same time higher ID'
        );

        $tieLower = $this->createDelivery(
            $customer,
            $tieLowerId,
            'Same time lower ID'
        );

        $newest = $this->createDelivery(
            $customer,
            $newestId,
            'Newest delivery'
        );

        DB::table('custom_deliveries')
            ->where('custom_delivery_id', $older->custom_delivery_id)
            ->update([
                'created_at' => '2026-12-20 08:00:00',
            ]);

        DB::table('custom_deliveries')
            ->whereIn('custom_delivery_id', [
                $tieHigher->custom_delivery_id,
                $tieLower->custom_delivery_id,
            ])
            ->update([
                'created_at' => '2026-12-21 08:00:00',
            ]);

        DB::table('custom_deliveries')
            ->where('custom_delivery_id', $newest->custom_delivery_id)
            ->update([
                'created_at' => '2026-12-22 08:00:00',
            ]);

        $token = $this->authenticate($admin);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/custom-deliveries');

        $response
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 4)
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $newestId
            )
            ->assertJsonPath(
                'data.custom_deliveries.1.custom_delivery_id',
                $tieLowerId
            )
            ->assertJsonPath(
                'data.custom_deliveries.2.custom_delivery_id',
                $tieHigherId
            )
            ->assertJsonPath(
                'data.custom_deliveries.3.custom_delivery_id',
                $olderId
            );
    }
}
