<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AccountDirectoryValidationTest extends TestCase
{
    use RefreshDatabase;

    private function createRootAdmin(): Account
    {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Root Admin',
            'phone' => null,
            'email' => 'account-directory-validation@example.com',
            'password' => 'Password1',
            'role' => 'ROOT_SUPER_ADMIN',
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(Account $account): static
    {
        $token = 'account-directory-validation-'.Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $this->withHeader(
            'Authorization',
            'Bearer '.$token
        );
    }

    public function test_directory_rejects_invalid_status_filter(): void
    {
        $root = $this->createRootAdmin();

        $this->authenticate($root)
            ->getJson('/api/admin/account-directory?status=UNKNOWN')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['status']);
    }

    public function test_directory_rejects_invalid_role_filter(): void
    {
        $root = $this->createRootAdmin();

        $this->authenticate($root)
            ->getJson('/api/admin/account-directory?role=INVALID_ROLE')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['role']);
    }

    public function test_directory_rejects_search_longer_than_one_hundred_characters(): void
    {
        $root = $this->createRootAdmin();

        $search = str_repeat('A', 101);

        $this->authenticate($root)
            ->getJson('/api/admin/account-directory?search='.$search)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['search']);
    }

    public function test_directory_rejects_page_less_than_one(): void
    {
        $root = $this->createRootAdmin();

        $this->authenticate($root)
            ->getJson('/api/admin/account-directory?page=0')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['page']);
    }

    public function test_directory_rejects_per_page_below_minimum(): void
    {
        $root = $this->createRootAdmin();

        $this->authenticate($root)
            ->getJson('/api/admin/account-directory?per_page=4')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['per_page']);
    }

    public function test_directory_rejects_per_page_above_maximum(): void
    {
        $root = $this->createRootAdmin();

        $this->authenticate($root)
            ->getJson('/api/admin/account-directory?per_page=101')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['per_page']);
    }

    public function test_directory_accepts_maximum_per_page_value(): void
    {
        $root = $this->createRootAdmin();

        $this->authenticate($root)
            ->getJson('/api/admin/account-directory?per_page=100')
            ->assertOk()
            ->assertJsonPath('data.pagination.per_page', 100);
    }

    public function test_directory_accepts_minimum_per_page_value(): void
    {
        $root = $this->createRootAdmin();

        $this->authenticate($root)
            ->getJson('/api/admin/account-directory?per_page=5')
            ->assertOk()
            ->assertJsonPath('data.pagination.per_page', 5);
    }
}
