<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryCompletionProofPrivacyTest extends TestCase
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
        $token = 'completion-proof-privacy-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    public function test_detail_exposes_proof_availability_without_exposing_storage_path(): void
    {
        $root = $this->createAccount(
            'Proof Privacy Root',
            'proof-privacy-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Proof Privacy Customer',
            'proof-privacy-customer@example.com'
        );

        $privatePath = 'private/completion-proofs/secret-proof-12345.jpg';

        $delivery = CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => null,
            'assigned_runner_account_id' => null,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Ujian privasi completion proof',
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
            'status' => CustomDelivery::STATUS_COMPLETED,
            'completion_proof_path' => $privatePath,
            'completed_at' => now(),
            'platform_fee_rate' => '20.0000',
            'platform_fee_amount' => '2.00',
            'customer_total' => '12.00',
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
                'data.custom_delivery.has_completion_proof',
                true
            )
            ->assertJsonMissingPath(
                'data.custom_delivery.completion_proof_path'
            )
            ->assertJsonMissing([
                'completion_proof_path' => $privatePath,
            ]);

        $this->assertStringNotContainsString(
            $privatePath,
            $response->getContent(),
            'API tidak boleh mendedahkan laluan storage completion proof.'
        );
    }

    public function test_detail_reports_false_when_completion_proof_does_not_exist(): void
    {
        $root = $this->createAccount(
            'No Proof Privacy Root',
            'no-proof-privacy-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'No Proof Privacy Customer',
            'no-proof-privacy-customer@example.com'
        );

        $delivery = CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => null,
            'assigned_runner_account_id' => null,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Ujian tanpa completion proof',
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
            'status' => CustomDelivery::STATUS_OPEN,
            'completion_proof_path' => null,
            'platform_fee_rate' => null,
            'platform_fee_amount' => null,
            'customer_total' => null,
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
            ->assertJsonPath(
                'data.custom_delivery.has_completion_proof',
                false
            )
            ->assertJsonMissingPath(
                'data.custom_delivery.completion_proof_path'
            );
    }
}
