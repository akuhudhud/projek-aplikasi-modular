<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\AdminPushSubscription;
use App\Services\AdminWebPushService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminWebPushServiceTest extends TestCase
{
    use RefreshDatabase;

    private AdminWebPushService $service;

    protected function setUp(): void
    {
        parent::setUp();

        $this->service = new AdminWebPushService();

        config([
            'services.webpush.subject' => null,
            'services.webpush.public_key' => null,
            'services.webpush.private_key' => null,
        ]);
    }

    private function createAccount(): Account
    {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Web Push Test',
            'phone' => null,
            'email' => Str::uuid().'@example.test',
            'password' => 'Password1',
            'role' => 'SUPER_ADMIN',
            'status' => 'ACTIVE',
        ]);
    }

    private function createSubscription(
        Account $account
    ): AdminPushSubscription {
        return AdminPushSubscription::create([
            'account_id' => $account->id,
            'endpoint' => 'https://push.example.test/subscription/123',
            'endpoint_hash' => hash(
                'sha256',
                'https://push.example.test/subscription/123'
            ),
            'public_key' => 'test-public-key',
            'auth_token' => 'test-auth-token',
            'content_encoding' => 'aes128gcm',
        ]);
    }

    public function test_missing_vapid_configuration_skips_delivery(): void
    {
        $account = $this->createAccount();

        $result = $this->service->sendToAccount(
            $account,
            [
                'title' => 'Ujian',
                'body' => 'Notifikasi ujian.',
            ]
        );

        $this->assertSame([
            'sent' => 0,
            'failed' => 0,
            'expired' => 0,
            'skipped' => true,
        ], $result);
    }

    public function test_missing_vapid_configuration_does_not_delete_subscription(): void
    {
        $account = $this->createAccount();
        $subscription = $this->createSubscription($account);

        $result = $this->service->sendToAccount(
            $account,
            [
                'title' => 'Ujian',
                'body' => 'Notifikasi ujian.',
            ]
        );

        $this->assertTrue($result['skipped']);
        $this->assertSame(1, $account->pushSubscriptions()->count());

        $this->assertDatabaseHas('admin_push_subscriptions', [
            'id' => $subscription->id,
            'account_id' => $account->id,
        ]);
    }

    public function test_account_without_subscriptions_returns_zero_delivery_counts(): void
    {
        config([
            'services.webpush.subject' => 'mailto:admin@example.test',
            'services.webpush.public_key' => 'test-public-key',
            'services.webpush.private_key' => 'test-private-key',
        ]);

        $account = $this->createAccount();

        $result = $this->service->sendToAccount(
            $account,
            [
                'title' => 'Ujian',
                'body' => 'Notifikasi ujian.',
            ]
        );

        $this->assertSame([
            'sent' => 0,
            'failed' => 0,
            'expired' => 0,
            'skipped' => false,
        ], $result);
    }
}
