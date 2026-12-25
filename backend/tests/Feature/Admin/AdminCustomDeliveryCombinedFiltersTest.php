<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryCombinedFiltersTest extends TestCase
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
        $token = 'combined-filters-'.Str::random(24);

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
        string $status,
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
                'address' => 'Pickup',
                'latitude' => 6.1,
                'longitude' => 116.1,
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop',
                'latitude' => 6.2,
                'longitude' => 116.2,
            ],
            'status' => $status,
        ]);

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

    public function test_directory_applies_status_date_and_search_filters_together(): void
    {
        $root = $this->createAccount(
            'Combined Filter Root',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Combined Filter Customer'
        );

        $matching = $this->createDelivery(
            $customer,
            'Dokumen Sabah penting',
            CustomDelivery::STATUS_COMPLETED,
            '2026-12-20 10:00:00'
        );

        $wrongStatus = $this->createDelivery(
            $customer,
            'Dokumen Sabah status salah',
            CustomDelivery::STATUS_OPEN,
            '2026-12-20 11:00:00'
        );

        $wrongDate = $this->createDelivery(
            $customer,
            'Dokumen Sabah tarikh luar',
            CustomDelivery::STATUS_COMPLETED,
            '2026-12-25 10:00:00'
        );

        $wrongSearch = $this->createDelivery(
            $customer,
            'Penghantaran barang biasa',
            CustomDelivery::STATUS_COMPLETED,
            '2026-12-20 12:00:00'
        );

        $token = $this->authenticate($root);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries'
            .'?status=COMPLETED'
            .'&date_from=2026-12-20'
            .'&date_to=2026-12-21'
            .'&search=Dokumen Sabah'
        );

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonCount(
                1,
                'data.custom_deliveries'
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $matching->custom_delivery_id
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.status',
                CustomDelivery::STATUS_COMPLETED
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.description',
                'Dokumen Sabah penting'
            );

        $returnedIds = collect(
            $response->json('data.custom_deliveries')
        )->pluck('custom_delivery_id')->all();

        $this->assertNotContains(
            $wrongStatus->custom_delivery_id,
            $returnedIds
        );

        $this->assertNotContains(
            $wrongDate->custom_delivery_id,
            $returnedIds
        );

        $this->assertNotContains(
            $wrongSearch->custom_delivery_id,
            $returnedIds
        );
    }
}
