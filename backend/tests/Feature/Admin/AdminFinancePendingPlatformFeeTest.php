<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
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

        CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $runner->id,
            'assigned_runner_account_id' => $runner->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Pending fee test delivery',
            'pickup_location_snapshot' => [
                'address' => 'Pickup test',
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop test',
            ],
            'status' => CustomDelivery::STATUS_COMPLETED,
            'completed_at' => now(),
            'platform_fee_rate' => '20.0000',
            'platform_fee_amount' => '7.50',
            'customer_total' => '57.50',
            'fee_debit_status' => CustomDelivery::FEE_DEBIT_PENDING,
        ]);

        $token = 'pending-platform-fee-admin-token';

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $admin->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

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
