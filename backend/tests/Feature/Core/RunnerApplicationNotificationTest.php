<?php

namespace Tests\Feature\Core;

use App\Models\Account;
use App\Models\DrivingLicenseCatalog;
use App\Models\DrivingLicenseType;
use App\Models\IdentityVerification;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class RunnerApplicationNotificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');

        $type = DrivingLicenseType::create([
            'id' => (string) Str::uuid(),
            'code' => 'GENERAL',
            'name' => 'Lesen Am',
            'description' => null,
            'is_active' => true,
            'sort_order' => 1,
        ]);

        DrivingLicenseCatalog::create([
            'id' => (string) Str::uuid(),
            'driving_license_type_id' => $type->id,
            'code' => 'D',
            'name' => 'Kelas D',
            'description' => null,
            'is_active' => true,
            'sort_order' => 1,
        ]);
    }

    private function createAccount(string $role): Account
    {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Notification Test',
            'phone' => null,
            'email' => Str::uuid().'@example.test',
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(
        Account $account,
        string $token
    ): void {
        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);
    }

    public function test_runner_application_submission_creates_only_one_admin_notification(): void
    {
        $applicant = $this->createAccount('USER');
        $admin = $this->createAccount('ROOT_SUPER_ADMIN');

        IdentityVerification::create([
            'id' => (string) Str::uuid(),
            'account_id' => $applicant->id,
            'verified_name' => 'Nama Pemohon',
            'mykad_number' => '900101145678',
            'status' => IdentityVerification::STATUS_VERIFIED,
            'submitted_at' => now(),
            'reviewed_at' => now(),
        ]);

        $token = 'runner-notification-test-token';

        $this->authenticate($applicant, $token);

        $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->post(
            '/api/me/runner-application',
            [
                'license_number' => 'D123456789012',
                'license_type' => 'GENERAL',
                'license_class' => 'D',
                'expires_at' => now()->addYear()->toDateString(),
                'document' => UploadedFile::fake()->create(
                    'lesen.pdf',
                    100,
                    'application/pdf'
                ),
            ]
        )->assertCreated()
            ->assertJsonPath('success', true);

        $notifications = DB::table('notifications')
            ->where('notifiable_type', Account::class)
            ->where('notifiable_id', $admin->id)
            ->get();

        $this->assertCount(
            1,
            $notifications,
            'Satu permohonan Runner hanya boleh menghasilkan satu notifikasi Admin.'
        );

        $notificationData = json_decode(
            $notifications->first()->data,
            true
        );

        $this->assertSame(
            'runner.application_submitted',
            $notificationData['event']
        );

        $this->assertSame(
            'RUNNER_APPLICATION',
            $notificationData['category']
        );

        $this->assertSame(
            '/runner-applications',
            $notificationData['action_path']
        );

        $this->assertNotSame(
            'runner.license_submitted',
            $notificationData['event']
        );
    }
}
