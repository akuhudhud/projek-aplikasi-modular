<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\CustomDeliveryQuotation;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryQuotationOrderingTest extends TestCase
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
        $token = 'custom-delivery-quotation-order-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function createDelivery(Account $customer): CustomDelivery
    {
        return CustomDelivery::create([
            'custom_delivery_id' => (string) Str::uuid(),
            'customer_account_id' => $customer->id,
            'target_runner_account_id' => null,
            'assigned_runner_account_id' => null,
            'source_type' => CustomDelivery::SOURCE_CUSTOMER_APP,
            'task_class' => CustomDelivery::TASK_CLASS_PICKUP_DELIVERY,
            'description' => 'Ujian susunan quotation',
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
            'platform_fee_rate' => null,
            'platform_fee_amount' => null,
            'customer_total' => null,
        ]);
    }

    private function createQuotation(
        CustomDelivery $delivery,
        Account $runner
    ): CustomDeliveryQuotation {
        return CustomDeliveryQuotation::create([
            'quotation_id' => (string) Str::uuid(),
            'custom_delivery_id' => $delivery->custom_delivery_id,
            'runner_account_id' => $runner->id,
            'amount' => '10.00',
            'currency' => 'MYR',
            'message' => 'Quotation ujian',
            'status' => CustomDeliveryQuotation::STATUS_SUBMITTED,
        ]);
    }

    public function test_detail_returns_quotations_in_oldest_first_order(): void
    {
        $root = $this->createAccount(
            'Quotation Order Root',
            'quotation-order-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Quotation Order Customer',
            'quotation-order-customer@example.com'
        );

        $firstRunner = $this->createAccount(
            'First Runner',
            'quotation-order-first-runner@example.com'
        );

        $secondRunner = $this->createAccount(
            'Second Runner',
            'quotation-order-second-runner@example.com'
        );

        $delivery = $this->createDelivery($customer);

        // Rekod quotation baharu dimasukkan dahulu.
        $newerQuotation = $this->createQuotation(
            $delivery,
            $secondRunner
        );

        // Rekod quotation lama dimasukkan kemudian.
        $olderQuotation = $this->createQuotation(
            $delivery,
            $firstRunner
        );

        // Tetapkan masa secara terus supaya tidak ditimpa Eloquent.
        DB::table('custom_delivery_quotations')
            ->where('quotation_id', $olderQuotation->quotation_id)
            ->update([
                'created_at' => '2026-12-20 10:00:00',
            ]);

        DB::table('custom_delivery_quotations')
            ->where('quotation_id', $newerQuotation->quotation_id)
            ->update([
                'created_at' => '2026-12-21 10:00:00',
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
                'data.custom_delivery.quotations.0.quotation_id',
                $olderQuotation->quotation_id
            )
            ->assertJsonPath(
                'data.custom_delivery.quotations.0.runner.profile_name',
                'First Runner'
            )
            ->assertJsonPath(
                'data.custom_delivery.quotations.1.quotation_id',
                $newerQuotation->quotation_id
            )
            ->assertJsonPath(
                'data.custom_delivery.quotations.1.runner.profile_name',
                'Second Runner'
            )
            ->assertJsonPath(
                'data.custom_delivery.quotations_count',
                2
            );
    }
}
