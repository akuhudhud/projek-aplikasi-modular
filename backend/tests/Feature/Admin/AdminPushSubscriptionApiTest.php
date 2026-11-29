<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\AdminPushSubscription;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminPushSubscriptionApiTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(
        string $role = 'SUPER_ADMIN'
    ): Account {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Push Test Admin',
            'phone' => null,
            'email' => Str::uuid().'@example.test',
            'password' => 'Password1',
            'role' => $role,
            'status' => 'ACTIVE',
        ]);
    }

    private function authenticate(Account $account): static
    {
        $token = 'push-test-'.Str::random(32);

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

    private function subscriptionPayload(): array
    {
        return [
            'endpoint' => 'https://push.example.com/subscription/test-123',
            'keys' => [
                'p256dh' => 'abcdefghijklmnopqrstuvwxyz123456',
                'auth' => 'abcdefghijklmnopqrstuvwxyz123456',
            ],
            'content_encoding' => 'aes128gcm',
        ];
    }

    public function test_push_public_key_requires_authentication(): void
    {
        $this->getJson('/api/admin/push-public-key')
            ->assertUnauthorized();
    }

    public function test_admin_can_retrieve_vapid_public_key(): void
    {
        $admin = $this->createAccount();

        config()->set(
            'services.webpush.public_key',
            'test-vapid-public-key'
        );

        $this->authenticate($admin)
            ->getJson('/api/admin/push-public-key')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath(
                'data.public_key',
                'test-vapid-public-key'
            );
    }

    public function test_missing_vapid_configuration_returns_service_unavailable(): void
    {
        $admin = $this->createAccount();

        config()->set('services.webpush.public_key', null);

        $this->authenticate($admin)
            ->getJson('/api/admin/push-public-key')
            ->assertStatus(503)
            ->assertJsonPath('success', false);
    }

    public function test_regular_user_cannot_retrieve_vapid_public_key(): void
    {
        $user = $this->createAccount('USER');

        $this->authenticate($user)
            ->getJson('/api/admin/push-public-key')
            ->assertForbidden()
            ->assertJsonPath('success', false);
    }

    public function test_admin_can_register_push_subscription(): void
    {
        $admin = $this->createAccount();

        $payload = $this->subscriptionPayload();

        $this->authenticate($admin)
            ->postJson('/api/admin/push-subscriptions', $payload)
            ->assertCreated()
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('admin_push_subscriptions', [
            'account_id' => $admin->id,
            'endpoint' => $payload['endpoint'],
            'endpoint_hash' => hash(
                'sha256',
                $payload['endpoint']
            ),
            'content_encoding' => 'aes128gcm',
        ]);
    }

    public function test_duplicate_subscription_updates_existing_record(): void
    {
        $admin = $this->createAccount();

        $payload = $this->subscriptionPayload();

        $this->authenticate($admin)
            ->postJson('/api/admin/push-subscriptions', $payload)
            ->assertCreated();

        $this->authenticate($admin)
            ->postJson('/api/admin/push-subscriptions', $payload)
            ->assertCreated();

        $this->assertDatabaseCount(
            'admin_push_subscriptions',
            1
        );
    }

    public function test_http_endpoint_is_rejected(): void
    {
        $admin = $this->createAccount();

        $payload = $this->subscriptionPayload();
        $payload['endpoint'] = 'http://push.example.com/subscription/test';

        $this->authenticate($admin)
            ->postJson('/api/admin/push-subscriptions', $payload)
            ->assertUnprocessable()
            ->assertJsonPath('success', false);
    }

    public function test_incomplete_subscription_keys_are_rejected(): void
    {
        $admin = $this->createAccount();

        $payload = $this->subscriptionPayload();
        unset($payload['keys']['auth']);

        $this->authenticate($admin)
            ->postJson('/api/admin/push-subscriptions', $payload)
            ->assertUnprocessable();
    }

    public function test_admin_can_delete_own_subscription(): void
    {
        $admin = $this->createAccount();

        $payload = $this->subscriptionPayload();

        $this->authenticate($admin)
            ->postJson('/api/admin/push-subscriptions', $payload)
            ->assertCreated();

        $this->authenticate($admin)
            ->deleteJson('/api/admin/push-subscriptions', [
                'endpoint' => $payload['endpoint'],
            ])
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseMissing(
            'admin_push_subscriptions',
            [
                'account_id' => $admin->id,
                'endpoint_hash' => hash(
                    'sha256',
                    $payload['endpoint']
                ),
            ]
        );
    }

    public function test_admin_cannot_delete_another_accounts_subscription(): void
    {
        $owner = $this->createAccount();
        $otherAdmin = $this->createAccount();

        $payload = $this->subscriptionPayload();

        $this->authenticate($owner)
            ->postJson('/api/admin/push-subscriptions', $payload)
            ->assertCreated();

        $this->authenticate($otherAdmin)
            ->deleteJson('/api/admin/push-subscriptions', [
                'endpoint' => $payload['endpoint'],
            ])
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('admin_push_subscriptions', [
            'account_id' => $owner->id,
            'endpoint_hash' => hash(
                'sha256',
                $payload['endpoint']
            ),
        ]);
    }

    public function test_regular_user_cannot_register_push_subscription(): void
    {
        $user = $this->createAccount('USER');

        $this->authenticate($user)
            ->postJson(
                '/api/admin/push-subscriptions',
                $this->subscriptionPayload()
            )
            ->assertForbidden()
            ->assertJsonPath('success', false);

        $this->assertDatabaseCount(
            'admin_push_subscriptions',
            0
        );
    }
}
