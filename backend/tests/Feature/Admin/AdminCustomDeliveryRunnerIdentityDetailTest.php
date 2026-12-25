<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryRunnerIdentityDetailTest extends TestCase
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
        $token = 'runner-identity-detail-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_detail_distinguishes_target_runner_from_assigned_runner(): void
    {
        $root = $this->createAccount(
            'Runner Identity Root',
            'runner-identity-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Runner Identity Customer',
            'runner-identity-customer@example.com'
        );

        $targetRunner = $this->createAccount(
            'Original Target Runner',
            'original-target-runner@example.com'
        );

        $assignedRunner = $this->createAccount(
            'Actual Assigned Runner',
            'actual-assigned-runner@example.com'
        );

        $delivery = CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => $targetRunner->id,
            'assigned_runner_account_id' => $assignedRunner->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Ujian pemetaan identiti runner',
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
            'platform_fee_rate' => '20.0000',
            'platform_fee_amount' => '2.00',
            'customer_total' => '12.00',
        ]);

        $quotation = CustomDeliveryQuotation::create([
            'quotation_id' => (string) Str::uuid(),
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'runner_account_id' => $assignedRunner->id,
            'amount' => '10.00',
            'currency' => 'MYR',
            'message' => 'Quotation daripada assigned runner',
            'status' => CustomDeliveryQuotation::STATUS_ACCEPTED,
            'accepted_at' => now(),
        ]);

        $delivery->update([
            'winning_quotation_id' => $quotation->quotation_id,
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
            ->assertJsonPath(
                'data.custom_delivery.custom_delivery_id',
                $delivery->custom_delivery_id
            )
            ->assertJsonPath(
                'data.custom_delivery.customer.account_id',
                $customer->id
            )
            ->assertJsonPath(
                'data.custom_delivery.target_runner.account_id',
                $targetRunner->id
            )
            ->assertJsonPath(
                'data.custom_delivery.target_runner.profile_name',
                'Original Target Runner'
            )
            ->assertJsonPath(
                'data.custom_delivery.assigned_runner.account_id',
                $assignedRunner->id
            )
            ->assertJsonPath(
                'data.custom_delivery.assigned_runner.profile_name',
                'Actual Assigned Runner'
            )
            ->assertJsonPath(
                'data.custom_delivery.winning_quotation_id',
                $quotation->quotation_id
            )
            ->assertJsonPath(
                'data.custom_delivery.quotations.0.quotation_id',
                $quotation->quotation_id
            )
            ->assertJsonPath(
                'data.custom_delivery.quotations.0.runner.account_id',
                $assignedRunner->id
            )
            ->assertJsonPath(
                'data.custom_delivery.quotations.0.runner.profile_name',
                'Actual Assigned Runner'
            );

        $data = $response->json('data.custom_delivery');

        $this->assertNotSame(
            $data['target_runner']['account_id'],
            $data['assigned_runner']['account_id'],
            'Target Runner dan Assigned Runner mesti dikenal pasti secara berasingan.'
        );

        $this->assertSame(
            $assignedRunner->id,
            $data['quotations'][0]['runner']['account_id'],
            'Runner quotation mesti merujuk kepada pemilik quotation sebenar.'
        );
    }
}
