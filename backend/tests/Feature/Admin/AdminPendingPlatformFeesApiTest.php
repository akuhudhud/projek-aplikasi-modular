<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminPendingPlatformFeesApiTest extends TestCase
{
    use RefreshDatabase;

    private int $phoneSequence = 0;

    public function test_pending_platform_fees_api_returns_only_completed_pending_fees(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'pending-api-admin@example.com'
        );

        $runner = $this->createAccount(
            'USER',
            'pending-api-runner@example.com',
            'Runner Pending API'
        );

        $pendingDelivery = $this->createDelivery(
            $runner,
            CustomDelivery::STATUS_COMPLETED,
            CustomDelivery::FEE_DEBIT_PENDING,
            '7.50',
            now()
        );

        $this->createDelivery(
            $runner,
            CustomDelivery::STATUS_COMPLETED,
            CustomDelivery::FEE_DEBITED,
            '5.00',
            now()
        );

        $this->createDelivery(
            $runner,
            CustomDelivery::STATUS_COMPLETED,
            CustomDelivery::FEE_DEBIT_NOT_DUE,
            '3.00',
            now()
        );

        $this->createDelivery(
            $runner,
            CustomDelivery::STATUS_CANCELLED,
            CustomDelivery::FEE_DEBIT_PENDING,
            '9.00',
            now()
        );

        $token = 'pending-api-list-token';

        $this->authenticate($admin, $token);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/pending-platform-fees')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.items.0.custom_delivery_id',
                $pendingDelivery->custom_delivery_id
            )
            ->assertJsonPath(
                'data.items.0.runner_account_id',
                $runner->id
            )
            ->assertJsonPath(
                'data.items.0.runner_name',
                'Runner Pending API'
            )
            ->assertJsonPath(
                'data.items.0.runner_phone',
                $runner->phone
            )
            ->assertJsonPath(
                'data.items.0.platform_fee_amount',
                7.5
            )
            ->assertJsonPath(
                'data.items.0.currency',
                'MYR'
            )
            ->assertJsonPath(
                'data.items.0.fee_debit_status',
                CustomDelivery::FEE_DEBIT_PENDING
            );
    }

    public function test_pending_platform_fees_api_filters_by_completion_date(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'pending-api-date-admin@example.com'
        );

        $runner = $this->createAccount(
            'USER',
            'pending-api-date-runner@example.com'
        );

        $selectedDate = now()->subDay()->startOfDay();

        $this->createDelivery(
            $runner,
            CustomDelivery::STATUS_COMPLETED,
            CustomDelivery::FEE_DEBIT_PENDING,
            '8.00',
            $selectedDate->copy()->setTime(10, 0)
        );

        $this->createDelivery(
            $runner,
            CustomDelivery::STATUS_COMPLETED,
            CustomDelivery::FEE_DEBIT_PENDING,
            '12.00',
            $selectedDate->copy()->subDays(5)
        );

        $token = 'pending-api-date-token';

        $this->authenticate($admin, $token);

        $date = $selectedDate->toDateString();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson(
                '/api/admin/finance/pending-platform-fees'
                .'?date_from='.$date
                .'&date_to='.$date
            )
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.items.0.platform_fee_amount',
                8.0
            );
    }

    public function test_pending_platform_fees_api_searches_delivery_id_runner_name_and_phone(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'pending-api-search-admin@example.com'
        );

        $runner = $this->createAccount(
            'USER',
            'pending-api-search-runner@example.com',
            'Runner Search Target'
        );

        $delivery = $this->createDelivery(
            $runner,
            CustomDelivery::STATUS_COMPLETED,
            CustomDelivery::FEE_DEBIT_PENDING,
            '6.50',
            now()
        );

        $token = 'pending-api-search-token';

        $this->authenticate($admin, $token);

        $headers = [
            'Authorization' => 'Bearer '.$token,
        ];

        $this->withHeaders($headers)
            ->getJson(
                '/api/admin/finance/pending-platform-fees'
                .'?search='.urlencode($delivery->custom_delivery_id)
            )
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1);

        $this->withHeaders($headers)
            ->getJson(
                '/api/admin/finance/pending-platform-fees'
                .'?search='.urlencode('Runner Search Target')
            )
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1);

        $this->withHeaders($headers)
            ->getJson(
                '/api/admin/finance/pending-platform-fees'
                .'?search='.urlencode($runner->phone)
            )
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1);
    }

    public function test_pending_platform_fees_api_supports_pagination(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'pending-api-page-admin@example.com'
        );

        $runner = $this->createAccount(
            'USER',
            'pending-api-page-runner@example.com'
        );

        for ($index = 0; $index < 3; $index++) {
            $this->createDelivery(
                $runner,
                CustomDelivery::STATUS_COMPLETED,
                CustomDelivery::FEE_DEBIT_PENDING,
                '4.00',
                now()->subMinutes($index)
            );
        }

        $token = 'pending-api-page-token';

        $this->authenticate($admin, $token);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson(
                '/api/admin/finance/pending-platform-fees'
                .'?per_page=2&page=1'
            )
            ->assertOk()
            ->assertJsonPath('data.pagination.current_page', 1)
            ->assertJsonPath('data.pagination.per_page', 2)
            ->assertJsonPath('data.pagination.total', 3)
            ->assertJsonPath('data.pagination.last_page', 2)
            ->assertJsonCount(2, 'data.items');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson(
                '/api/admin/finance/pending-platform-fees'
                .'?per_page=2&page=2'
            )
            ->assertOk()
            ->assertJsonPath('data.pagination.current_page', 2)
            ->assertJsonCount(1, 'data.items');
    }

    public function test_pending_platform_fees_api_returns_empty_list_when_no_pending_fees_exist(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'pending-api-empty-admin@example.com'
        );

        $token = 'pending-api-empty-token';

        $this->authenticate($admin, $token);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/finance/pending-platform-fees')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 0)
            ->assertJsonCount(0, 'data.items');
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
            'description' => 'Pending platform fee API test',
            'pickup_location_snapshot' => [
                'address' => 'Pickup API test',
            ],
            'delivery_location_snapshot' => [
                'address' => 'Drop API test',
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
        string $email,
        string $profileName = 'Pending Fee API Test'
    ): Account {
        $this->phoneSequence++;

        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $profileName,
            'email' => $email,
            'phone' => '601235'.str_pad(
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
