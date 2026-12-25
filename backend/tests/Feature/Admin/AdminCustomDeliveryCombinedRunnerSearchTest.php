<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryCombinedRunnerSearchTest extends TestCase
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
        $token = 'runner-search-filter-'.Str::random(24);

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
        ?Account $runner,
        string $description,
        string $status,
        string $createdAt
    ): CustomDelivery {
        $delivery = CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => null,
            'assigned_runner_account_id' => $runner?->id,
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

    public function test_directory_combines_assigned_runner_search_with_status_and_date_filters(): void
    {
        $root = $this->createAccount(
            'Runner Search Root',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Runner Search Customer'
        );

        $matchingRunner = $this->createAccount(
            'Kapten Runner Tuaran'
        );

        $otherRunner = $this->createAccount(
            'Runner Papar'
        );

        $matching = $this->createDelivery(
            $customer,
            $matchingRunner,
            'Penghantaran dokumen',
            CustomDelivery::STATUS_COMPLETED,
            '2026-12-20 10:00:00'
        );

        $this->createDelivery(
            $customer,
            $otherRunner,
            'Penghantaran lain',
            CustomDelivery::STATUS_COMPLETED,
            '2026-12-20 11:00:00'
        );

        $this->createDelivery(
            $customer,
            $matchingRunner,
            'Penghantaran belum selesai',
            CustomDelivery::STATUS_OPEN,
            '2026-12-20 12:00:00'
        );

        $this->createDelivery(
            $customer,
            $matchingRunner,
            'Penghantaran tarikh luar',
            CustomDelivery::STATUS_COMPLETED,
            '2026-12-25 10:00:00'
        );

        $token = $this->authenticate($root);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries'
            .'?search=Kapten Runner'
            .'&status=COMPLETED'
            .'&date_from=2026-12-20'
            .'&date_to=2026-12-21'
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
                'data.custom_deliveries.0.runner.account_id',
                $matchingRunner->id
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.runner.profile_name',
                'Kapten Runner Tuaran'
            );
    }
}
