<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryStatusFilterCoverageTest extends TestCase
{
    use RefreshDatabase;

    private function createRootAdmin(): array
    {
        $account = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Status Coverage Root',
            'phone' => '60'.random_int(100000000, 999999999),
            'email' => 'status-coverage-root@example.com',
            'password' => 'Password1',
            'role' => 'ROOT_SUPER_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $token = 'status-coverage-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return [$account, $token];
    }

    public function test_directory_accepts_every_supported_custom_delivery_status(): void
    {
        [, $token] = $this->createRootAdmin();

        $statuses = [
            'OPEN',
            'AWARDED',
            'ASSIGNED',
            'TO_PICKUP',
            'ARRIVED_PICKUP',
            'TO_DROP',
            'ARRIVED_DROP',
            'COMPLETED',
            'CANCELLED',
            'EXPIRED',
        ];

        foreach ($statuses as $status) {
            $this->withHeader(
                'Authorization',
                'Bearer '.$token
            )
                ->getJson(
                    '/api/admin/custom-deliveries?status='.$status
                )
                ->assertOk()
                ->assertJsonPath('success', true);
        }
    }
}
