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

class AdminCustomDeliveryQuotationDetailFieldsTest extends TestCase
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
        $token = 'quotation-detail-'.Str::random(24);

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
            'description' => 'Ujian medan quotation',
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

    public function test_detail_returns_all_quotation_fields_and_runner_details(): void
    {
        $root = $this->createAccount(
            'Quotation Detail Root',
            'quotation-detail-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $customer = $this->createAccount(
            'Quotation Detail Customer',
            'quotation-detail-customer@example.com'
        );

        $delivery = $this->createDelivery($customer);

        $baseCreatedAt = now()->subMinutes(30);

        $quotationCases = [
            [
                'status' => CustomDeliveryQuotation::STATUS_SUBMITTED,
                'amount' => '15.50',
                'message' => 'Quotation masih menunggu',
            ],
            [
                'status' => CustomDeliveryQuotation::STATUS_ACCEPTED,
                'amount' => '20.00',
                'message' => 'Quotation telah diterima',
            ],
            [
                'status' => CustomDeliveryQuotation::STATUS_NOT_SELECTED,
                'amount' => '25.75',
                'message' => 'Quotation tidak dipilih',
            ],
            [
                'status' => CustomDeliveryQuotation::STATUS_WITHDRAWN,
                'amount' => '30.00',
                'message' => 'Runner menarik quotation',
            ],
            [
                'status' => CustomDeliveryQuotation::STATUS_EXPIRED,
                'amount' => '35.25',
                'message' => 'Quotation telah tamat tempoh',
            ],
        ];

        $expected = [];

        foreach ($quotationCases as $index => $case) {
            $runner = $this->createAccount(
                'Quotation Runner '.$index,
                'quotation-runner-'.$index.'@example.com'
            );

            $createdAt = $baseCreatedAt->copy()
                ->addSeconds($index);

            $expiresAt = $createdAt->copy()->addDays(2);

            $acceptedAt = $case['status'] ===
                CustomDeliveryQuotation::STATUS_ACCEPTED
                    ? $createdAt->copy()->addMinutes(5)
                    : null;

            $withdrawnAt = $case['status'] ===
                CustomDeliveryQuotation::STATUS_WITHDRAWN
                    ? $createdAt->copy()->addMinutes(10)
                    : null;

            $quotation = CustomDeliveryQuotation::create([
                'quotation_id' => (string) Str::uuid(),
                'custom_delivery_id' => $delivery->custom_delivery_id,
                'runner_account_id' => $runner->id,
                'amount' => $case['amount'],
                'currency' => 'MYR',
                'message' => $case['message'],
                'status' => $case['status'],
                'expires_at' => $expiresAt,
                'accepted_at' => $acceptedAt,
                'withdrawn_at' => $withdrawnAt,
            ]);

            DB::table('custom_delivery_quotations')
                ->where('quotation_id', $quotation->quotation_id)
                ->update([
                    'created_at' => $createdAt,
                    'updated_at' => $createdAt,
                ]);

            $expected[] = [
                'quotation' => $quotation,
                'runner' => $runner,
                'case' => $case,
                'created_at' => $createdAt,
                'expires_at' => $expiresAt,
                'accepted_at' => $acceptedAt,
                'withdrawn_at' => $withdrawnAt,
            ];
        }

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
                'data.custom_delivery.customer.profile_name',
                'Quotation Detail Customer'
            )
            ->assertJsonPath(
                'data.custom_delivery.quotations_count',
                5
            )
            ->assertJsonCount(
                5,
                'data.custom_delivery.quotations'
            );

        foreach ($expected as $index => $item) {
            $quotation = $item['quotation'];
            $runner = $item['runner'];
            $case = $item['case'];

            $prefix = 'data.custom_delivery.quotations.'.$index;

            $response
                ->assertJsonPath(
                    $prefix.'.quotation_id',
                    $quotation->quotation_id
                )
                ->assertJsonPath(
                    $prefix.'.amount',
                    $case['amount']
                )
                ->assertJsonPath(
                    $prefix.'.currency',
                    'MYR'
                )
                ->assertJsonPath(
                    $prefix.'.message',
                    $case['message']
                )
                ->assertJsonPath(
                    $prefix.'.status',
                    $case['status']
                )
                ->assertJsonPath(
                    $prefix.'.runner.account_id',
                    $runner->id
                )
                ->assertJsonPath(
                    $prefix.'.runner.profile_name',
                    $runner->profile_name
                )
                ->assertJsonPath(
                    $prefix.'.runner.phone',
                    $runner->phone
                )
                ->assertJsonPath(
                    $prefix.'.runner.email',
                    $runner->email
                )
                ->assertJsonPath(
                    $prefix.'.runner.account_status',
                    'ACTIVE'
                );

            $quotationData = $response->json(
                'data.custom_delivery.quotations.'.$index
            );

            $this->assertNotNull(
                $quotationData['created_at'],
                'Quotation created_at mesti dipulangkan.'
            );

            $this->assertNotNull(
                $quotationData['expires_at'],
                'Quotation expires_at mesti dipulangkan.'
            );

            $this->assertSame(
                $item['accepted_at'] !== null,
                $quotationData['accepted_at'] !== null
            );

            $this->assertSame(
                $item['withdrawn_at'] !== null,
                $quotationData['withdrawn_at'] !== null
            );
        }
    }
}
