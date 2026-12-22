<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminRunnerDirectoryValidationTest extends TestCase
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
        $token = 'runner-validation-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function createRunner(
        string $name,
        string $email,
        string $status = Account::RUNNER_STATUS_APPROVED
    ): Account {
        $runner = $this->createAccount($name, $email);

        Account::query()
            ->whereKey($runner->id)
            ->update([
                'runner_status' => $status,
            ]);

        return $runner->fresh();
    }

    private function rootToken(): string
    {
        $root = $this->createAccount(
            'Validation Root',
            'runner-validation-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        return $this->authenticate($root);
    }

    public function test_invalid_runner_status_is_rejected(): void
    {
        $token = $this->rootToken();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/runners?status=PENDING')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['status']);
    }

    public function test_search_longer_than_100_characters_is_rejected(): void
    {
        $token = $this->rootToken();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/runners?search='.str_repeat('a', 101))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['search']);
    }

    public function test_page_must_be_a_positive_integer(): void
    {
        $token = $this->rootToken();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/runners?page=0')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['page']);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/runners?page=abc')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['page']);
    }

    public function test_per_page_below_minimum_is_rejected(): void
    {
        $token = $this->rootToken();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/runners?per_page=4')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['per_page']);
    }

    public function test_per_page_above_maximum_is_rejected(): void
    {
        $token = $this->rootToken();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/runners?per_page=101')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['per_page']);
    }

    public function test_directory_accepts_minimum_and_maximum_per_page(): void
    {
        $token = $this->rootToken();

        for ($index = 1; $index <= 100; $index++) {
            $this->createRunner(
                'Boundary Runner '.$index,
                'boundary-runner-'.$index.'@example.com'
            );
        }

        $minimumResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/runners?per_page=5');

        $minimumResponse->assertOk()
            ->assertJsonPath('data.pagination.per_page', 5)
            ->assertJsonCount(5, 'data.runners');

        $maximumResponse = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/runners?per_page=100');

        $maximumResponse->assertOk()
            ->assertJsonPath('data.pagination.per_page', 100)
            ->assertJsonCount(100, 'data.runners');
    }

    public function test_directory_excludes_pending_and_rejected_runners(): void
    {
        $token = $this->rootToken();

        $approved = $this->createRunner(
            'Approved Boundary Runner',
            'boundary-approved@example.com',
            Account::RUNNER_STATUS_APPROVED
        );

        $suspended = $this->createRunner(
            'Suspended Boundary Runner',
            'boundary-suspended@example.com',
            Account::RUNNER_STATUS_SUSPENDED
        );

        $this->createRunner(
            'Pending Boundary Runner',
            'boundary-pending@example.com',
            Account::RUNNER_STATUS_PENDING
        );

        $this->createRunner(
            'Rejected Boundary Runner',
            'boundary-rejected@example.com',
            Account::RUNNER_STATUS_REJECTED
        );

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/runners');

        $response->assertOk()
            ->assertJsonPath('data.pagination.total', 2)
            ->assertJsonFragment([
                'id' => $approved->id,
            ])
            ->assertJsonFragment([
                'id' => $suspended->id,
            ])
            ->assertJsonMissing([
                'profile_name' => 'Pending Boundary Runner',
            ])
            ->assertJsonMissing([
                'profile_name' => 'Rejected Boundary Runner',
            ]);
    }
}
