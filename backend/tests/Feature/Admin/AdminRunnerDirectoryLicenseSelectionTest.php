<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\RunnerLicenseVerification;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminRunnerDirectoryLicenseSelectionTest extends TestCase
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
        $token = 'runner-license-selection-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function createVerifiedLicense(
        Account $runner,
        string $licenseType,
        string $submittedAt,
        ?string $id = null
    ): RunnerLicenseVerification {
        return RunnerLicenseVerification::create([
            'id' => $id ?? (string) Str::uuid(),
            'account_id' => $runner->id,
            'license_number' => Str::random(12),
            'license_type' => $licenseType,
            'license_class' => 'D',
            'expires_at' => now()->addYear()->toDateString(),
            'status' => RunnerLicenseVerification::STATUS_VERIFIED,
            'is_current' => true,
            'submitted_at' => $submittedAt,
            'disk' => 'local',
            'document_path' => 'runner-licenses/'.Str::uuid().'.jpg',
            'mime_type' => 'image/jpeg',
            'size_bytes' => 204800,
        ]);
    }

    private function createApprovedRunner(): array
    {
        $root = $this->createAccount(
            'License Selection Root',
            'license-selection-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $runner = $this->createAccount(
            'License Selection Runner',
            'license-selection-runner@example.com'
        );

        Account::query()
            ->whereKey($runner->id)
            ->update([
                'runner_status' => Account::RUNNER_STATUS_APPROVED,
            ]);

        return [$root, $runner->fresh()];
    }

    public function test_directory_returns_the_most_recent_current_verified_license(): void
    {
        [$root, $runner] = $this->createApprovedRunner();

        $this->createVerifiedLicense(
            $runner,
            'OLD_LICENSE',
            now()->subDays(30)->toDateTimeString()
        );

        $this->createVerifiedLicense(
            $runner,
            'LATEST_LICENSE',
            now()->subDays(2)->toDateTimeString()
        );

        $token = $this->authenticate($root);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/runners');

        $response->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.runners.0.current_license.license_type',
                'LATEST_LICENSE'
            )
            ->assertJsonPath(
                'data.runners.0.current_license.license_class',
                'D'
            )
            ->assertJsonPath(
                'data.runners.0.current_license.status',
                RunnerLicenseVerification::STATUS_VERIFIED
            );
    }

    public function test_directory_uses_highest_license_id_when_submission_dates_are_equal(): void
    {
        [$root, $runner] = $this->createApprovedRunner();

        $submittedAt = now()->subDays(2)->toDateTimeString();

        $this->createVerifiedLicense(
            $runner,
            'LOWER_ID_LICENSE',
            $submittedAt,
            '00000000-0000-4000-8000-000000000001'
        );

        $this->createVerifiedLicense(
            $runner,
            'HIGHER_ID_LICENSE',
            $submittedAt,
            '00000000-0000-4000-8000-000000000002'
        );

        $token = $this->authenticate($root);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->getJson('/api/admin/runners');

        $response->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.runners.0.current_license.license_type',
                'HIGHER_ID_LICENSE'
            )
            ->assertJsonPath(
                'data.runners.0.current_license.license_class',
                'D'
            )
            ->assertJsonPath(
                'data.runners.0.current_license.status',
                RunnerLicenseVerification::STATUS_VERIFIED
            );
    }
}
