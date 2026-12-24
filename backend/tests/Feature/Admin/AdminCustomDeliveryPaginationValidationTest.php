<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminCustomDeliveryPaginationValidationTest extends TestCase
{
    use RefreshDatabase;

    private function createRootAdmin(): array
    {
        $account = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Custom Delivery Validation Root',
            'phone' => '60'.random_int(100000000, 999999999),
            'email' => 'custom-delivery-validation-root@example.com',
            'password' => 'Password1',
            'role' => 'ROOT_SUPER_ADMIN',
            'status' => 'ACTIVE',
        ]);

        $token = 'custom-delivery-validation-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return [$account, $token];
    }

    public function test_directory_rejects_page_below_one(): void
    {
        [, $token] = $this->createRootAdmin();

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries?page=0'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['page']);
    }

    public function test_directory_rejects_per_page_below_one(): void
    {
        [, $token] = $this->createRootAdmin();

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries?per_page=0'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['per_page']);
    }

    public function test_directory_rejects_search_longer_than_191_characters(): void
    {
        [, $token] = $this->createRootAdmin();

        $search = str_repeat('A', 192);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson(
            '/api/admin/custom-deliveries?search='.$search
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['search']);
    }
}
