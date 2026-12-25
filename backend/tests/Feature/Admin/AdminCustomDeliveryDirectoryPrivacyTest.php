<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryDirectoryPrivacyTest extends TestCase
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
        $token = 'directory-privacy-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_directory_exposes_only_approved_summary_data(): void
    {
        $root = $this->createAccount(
            'Directory Privacy Root',
            'directory-privacy-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Directory Privacy Customer',
            'directory-privacy-customer@example.com'
        );

        $targetRunner = $this->createAccount(
            'Private Target Runner',
            'private-target-runner@example.com'
        );

        $assignedRunner = $this->createAccount(
            'Public Assigned Runner',
            'public-assigned-runner@example.com'
        );

        $privatePickupAddress = 'PRIVATE_PICKUP_ADDRESS_93821';
        $privateDropAddress = 'PRIVATE_DROP_ADDRESS_82731';
        $privateProofPath = 'private/completion-proofs/directory-secret.jpg';

        $delivery = CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => $targetRunner->id,
            'assigned_runner_account_id' => $assignedRunner->id,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Ujian privasi direktori Custom Delivery',
            'pickup_location_snapshot' => [
                'address' => $privatePickupAddress,
                'latitude' => 6.1234567,
                'longitude' => 116.1234567,
            ],
            'delivery_location_snapshot' => [
                'address' => $privateDropAddress,
                'latitude' => 5.9876543,
                'longitude' => 115.9876543,
            ],
            'status' => CustomDelivery::STATUS_COMPLETED,
            'completion_proof_path' => $privateProofPath,
            'completed_at' => now(),
            'platform_fee_rate' => '20.0000',
            'platform_fee_amount' => '2.00',
            'customer_total' => '12.00',
        ]);

        CustomDeliveryQuotation::create([
            'quotation_id' => (string) Str::uuid(),
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'runner_account_id' => $assignedRunner->id,
            'amount' => '10.00',
            'currency' => 'MYR',
            'message' => 'PRIVATE_QUOTATION_MESSAGE_12345',
            'status' => CustomDeliveryQuotation::STATUS_ACCEPTED,
            'accepted_at' => now(),
        ]);

        $token = $this->authenticate($root);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/custom-deliveries');

        $response
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $delivery->custom_delivery_id
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.customer.account_id',
                $customer->id
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.runner.account_id',
                $assignedRunner->id
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.runner.profile_name',
                'Public Assigned Runner'
            );

        $summary = $response->json('data.custom_deliveries.0');

        $this->assertArrayNotHasKey(
            'email',
            $summary['customer']
        );

        $this->assertArrayNotHasKey(
            'email',
            $summary['runner']
        );

        $this->assertArrayNotHasKey(
            'account_status',
            $summary['customer']
        );

        $this->assertArrayNotHasKey(
            'account_status',
            $summary['runner']
        );

        $this->assertArrayNotHasKey('target_runner', $summary);
        $this->assertArrayNotHasKey('locations', $summary);
        $this->assertArrayNotHasKey('pickup_location_snapshot', $summary);
        $this->assertArrayNotHasKey('delivery_location_snapshot', $summary);
        $this->assertArrayNotHasKey('quotations', $summary);
        $this->assertArrayNotHasKey('completion_proof_path', $summary);
        $this->assertArrayNotHasKey('has_completion_proof', $summary);

        $responseContent = $response->getContent();

        $this->assertStringNotContainsString(
            $customer->email,
            $responseContent
        );

        $this->assertStringNotContainsString(
            $targetRunner->email,
            $responseContent
        );

        $this->assertStringNotContainsString(
            $assignedRunner->email,
            $responseContent
        );

        $this->assertStringNotContainsString(
            $targetRunner->id,
            $responseContent
        );

        $this->assertStringNotContainsString(
            $privatePickupAddress,
            $responseContent
        );

        $this->assertStringNotContainsString(
            $privateDropAddress,
            $responseContent
        );

        $this->assertStringNotContainsString(
            $privateProofPath,
            $responseContent
        );

        $this->assertStringNotContainsString(
            'PRIVATE_QUOTATION_MESSAGE_12345',
            $responseContent
        );
    }
}
