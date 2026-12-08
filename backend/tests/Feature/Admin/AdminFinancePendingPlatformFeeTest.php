<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminFinancePendingPlatformFeeTest extends TestCase
{
    use RefreshDatabase;

    private int $phoneSequence = 0;

    public function test_finance_summary_reports_pending_platform_fees(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'pending-fee-admin@example.com'
        );

        $runner = $this->createAccount(
            'USER',
            'pending-fee-runner@example.com'
        );

        $this->createDelivery(
            $runner,
            CustomDelivery::STATUS_COMPLETED,
            CustomDelivery::FEE_DEBIT_PENDING,
            '7.50',
            now()
        );

        $token = 'pending-platform-fee-admin-token';

        $this->authenticate($admin, $token);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/summary')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.pending_platform_fees_count',
                1
            )
            ->assertJsonPath(
                'data.pending_platform_fees_total',
                7.5
            );
    }

    public function test_pending_platform_fees_respect_completion_date_and_status_filters(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'pending-fee-filter-admin@example.com'
        );

        $runner = $this->createAccount(
            'USER',
            'pending-fee-filter-runner@example.com'
        );

        $selectedDate = now()->subDay()->startOfDay();

        // Mesti dikira: selesai dalam tarikh dipilih dan fee pending.
        $this->createDelivery(
            $runner,
            CustomDelivery::STATUS_COMPLETED,
            CustomDelivery::FEE_DEBIT_PENDING,
            '7.50',
            $selectedDate->copy()->setTime(10, 0)
        );

        // Tidak dikira: selesai di luar julat tarikh.
        $this->createDelivery(
            $runner,
            CustomDelivery::STATUS_COMPLETED,
            CustomDelivery::FEE_DEBIT_PENDING,
            '12.00',
            $selectedDate->copy()->subDays(5)
        );

        // Tidak dikira: fee sudah didebitkan.
        $this->createDelivery(
            $runner,
            CustomDelivery::STATUS_COMPLETED,
            CustomDelivery::FEE_DEBITED,
            '5.00',
            $selectedDate->copy()->setTime(11, 0)
        );

        // Tidak dikira: fee belum sampai masa potongan.
        $this->createDelivery(
            $runner,
            CustomDelivery::STATUS_COMPLETED,
            CustomDelivery::FEE_DEBIT_NOT_DUE,
            '3.00',
            $selectedDate->copy()->setTime(12, 0)
        );

        // Tidak dikira: tugasan dibatalkan.
        $this->createDelivery(
            $runner,
            CustomDelivery::STATUS_CANCELLED,
            CustomDelivery::FEE_DEBIT_PENDING,
            '9.00',
            $selectedDate->copy()->setTime(13, 0)
        );

        $token = 'pending-platform-fee-filter-token';

        $this->authenticate($admin, $token);

        $date = $selectedDate->toDateString();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson(
                '/api/admin/finance/summary'
                .'?date_from='.$date
                .'&date_to='.$date
            )
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.pending_platform_fees_count',
                1
            )
            ->assertJsonPath(
                'data.pending_platform_fees_total',
                7.5
            )
            ->assertJsonPath(
                'data.completed_deliveries',
                3
            );
    }

    private function createDelivery(
        Account $runner,
        string $status,
        string $feeDebitStatus,
        string $platformFeeAmount,
        Carbon $completedAt
    ): CustomDelivery {
        return CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $runner->id,
            'assigned_runner_account_id' => $runner->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Finance pending fee test delivery',
            'pickup_location_snapshot' => [
                'address' => 'Pickup test',
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop test',
            ],
            'status' => $status,
            'completed_at' => $completedAt,
            'platform_fee_rate' => '20.0000',
            'platform_fee_amount' => $platformFeeAmount,
            'customer_total' => '57.50',
            'fee_debit_status' => $feeDebitStatus,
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

    private function createAccount(
        string $role,
        string $email
    ): Account {
        $this->phoneSequence++;

        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Pending Fee Test',
            'email' => $email,
            'phone' => '601234'.str_pad(
                (string) $this->phoneSequence,
                5,
                '0',
                STR_PAD_LEFT
            ),
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);
    }
}
