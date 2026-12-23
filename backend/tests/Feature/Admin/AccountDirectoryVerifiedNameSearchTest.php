<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\IdentityVerification;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AccountDirectoryVerifiedNameSearchTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(
        string $name,
        string $role = 'USER'
    ): Account {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => $name,
            'phone' => null,
            'email' => Str::uuid().'@example.test',
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(Account $account): static
    {
        $token = 'verified-name-search-'.Str::random(32);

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

    private function createIdentityVerification(
        Account $account,
        string $verifiedName,
        string $status
    ): void {
        IdentityVerification::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'verified_name' => $verifiedName,
            'mykad_number' => '900101145678',
            'status' => $status,
            'submitted_at' => now(),
            'reviewed_at' => $status === IdentityVerification::STATUS_VERIFIED
                ? now()
                : null,
        ]);
    }

    public function test_directory_search_finds_verified_identity_name(): void
    {
        $root = $this->createAccount(
            'Root Admin',
            'ROOT_SUPER_ADMIN'
        );

        $verified = $this->createAccount(
            'Display Name One'
        );

        $pending = $this->createAccount(
            'Display Name Two'
        );

        $this->createIdentityVerification(
            $verified,
            'Verified Real Name',
            IdentityVerification::STATUS_VERIFIED
        );

        $this->createIdentityVerification(
            $pending,
            'Verified Real Name Pending',
            IdentityVerification::STATUS_PENDING
        );

        $response = $this->authenticate($root)
            ->getJson(
                '/api/admin/account-directory?search=Verified Real Name'
            );

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonFragment([
                'id' => $verified->id,
                'profile_name' => 'Display Name One',
                'verified_name' => 'Verified Real Name',
            ])
            ->assertJsonMissing([
                'id' => $pending->id,
            ])
            ->assertJsonMissing([
                'verified_name' => 'Verified Real Name Pending',
            ]);
    }

    public function test_pending_identity_name_is_not_searchable(): void
    {
        $root = $this->createAccount(
            'Root Admin',
            'ROOT_SUPER_ADMIN'
        );

        $pending = $this->createAccount(
            'Pending Display Name'
        );

        $this->createIdentityVerification(
            $pending,
            'Pending Identity Search Name',
            IdentityVerification::STATUS_PENDING
        );

        $response = $this->authenticate($root)
            ->getJson(
                '/api/admin/account-directory?search=Pending Identity Search Name'
            );

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 0)
            ->assertJsonCount(0, 'data.accounts');
    }
}
