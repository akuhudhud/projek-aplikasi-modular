<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminDashboardDailyActivityTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    private function createAccount(
        string $role,
        string $email
    ): Account {
        $phoneSuffix = str_pad(
            (string) (abs(crc32($email)) % 100000000),
            8,
            '0',
            STR_PAD_LEFT
        );

        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Dashboard Activity Test',
            'email' => $email,
            'phone' => '601'.$phoneSuffix,
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(
        Account $account,
        string $token
    ): void {
        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);
    }

    private function createDelivery(
        Account $customer,
        string $status,
        ?string $completedAt = null,
        string $createdAt = '2026-12-21 12:00:00'
    ): CustomDelivery {
        $delivery = CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Daily activity test delivery',
            'pickup_location_snapshot' => [
                'address' => 'Pickup Test',
                'latitude' => 6.1,
                'longitude' => 116.1,
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop Test',
                'latitude' => 6.2,
                'longitude' => 116.2,
            ],
            'status' => $status,
            'completed_at' => $completedAt,
        ]);

        DB::table('custom_deliveries')
            ->where(
                'custom_delivery_id',
                $delivery->custom_delivery_id
            )
            ->update([
                'created_at' => $createdAt,
            ]);

        return $delivery;
    }

    public function test_dashboard_daily_activity_counts_created_and_completed_deliveries_for_last_seven_days(): void
    {
        Carbon::setTestNow(
            Carbon::parse('2026-12-21 12:00:00')
        );

        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'dashboard-activity-admin@example.com'
        );

        $customer = $this->createAccount(
            'USER',
            'dashboard-activity-customer@example.com'
        );

        // Created on the first day, completed on the second day.
        $this->createDelivery(
            $customer,
            CustomDelivery::STATUS_COMPLETED,
            '2026-12-16 10:00:00',
            '2026-12-15 09:00:00'
        );

        // Created and completed on the last day.
        $this->createDelivery(
            $customer,
            CustomDelivery::STATUS_COMPLETED,
            '2026-12-21 11:00:00',
            '2026-12-21 08:00:00'
        );

        // Created outside the range but completed inside the range.
        $this->createDelivery(
            $customer,
            CustomDelivery::STATUS_COMPLETED,
            '2026-12-15 14:00:00',
            '2026-12-14 10:00:00'
        );

        // Created outside the seven-day range in the future.
        $this->createDelivery(
            $customer,
            CustomDelivery::STATUS_OPEN,
            null,
            '2026-12-22 09:00:00'
        );

        $token = 'dashboard-activity-admin-token';

        $this->authenticate($admin, $token);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/dashboard');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(
                7,
                'data.tasks.daily_activity'
            )

            // 15 December
            ->assertJsonPath(
                'data.tasks.daily_activity.0.date',
                '2026-12-15'
            )
            ->assertJsonPath(
                'data.tasks.daily_activity.0.created',
                1
            )
            ->assertJsonPath(
                'data.tasks.daily_activity.0.completed',
                1
            )

            // 16 December
            ->assertJsonPath(
                'data.tasks.daily_activity.1.date',
                '2026-12-16'
            )
            ->assertJsonPath(
                'data.tasks.daily_activity.1.created',
                0
            )
            ->assertJsonPath(
                'data.tasks.daily_activity.1.completed',
                1
            )

            // 17 December
            ->assertJsonPath(
                'data.tasks.daily_activity.2.date',
                '2026-12-17'
            )
            ->assertJsonPath(
                'data.tasks.daily_activity.2.created',
                0
            )
            ->assertJsonPath(
                'data.tasks.daily_activity.2.completed',
                0
            )

            // 18 December
            ->assertJsonPath(
                'data.tasks.daily_activity.3.date',
                '2026-12-18'
            )

            // 19 December
            ->assertJsonPath(
                'data.tasks.daily_activity.4.date',
                '2026-12-19'
            )

            // 20 December
            ->assertJsonPath(
                'data.tasks.daily_activity.5.date',
                '2026-12-20'
            )

            // 21 December
            ->assertJsonPath(
                'data.tasks.daily_activity.6.date',
                '2026-12-21'
            )
            ->assertJsonPath(
                'data.tasks.daily_activity.6.created',
                1
            )
            ->assertJsonPath(
                'data.tasks.daily_activity.6.completed',
                1
            );
    }
}
