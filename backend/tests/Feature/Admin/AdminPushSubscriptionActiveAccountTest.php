<?php

namespace Tests\Feature\Admin;

use App\Models\Account;
use App\Models\AdminPushSubscription;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminPushSubscriptionActiveAccountTest extends TestCase
{
    use RefreshDatabase;

    private function createAccount(
        string $role = 'SUPER_ADMIN',
        string $status = 'ACTIVE'
    ): Account {
        return Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Push Access Admin',
            'phone' => null,
            'email' => Str::uuid().'@example.test',
            'password' => 'Password1',
            'role' => $role,
            'status' => $status,
        ]);
    }

    private function authenticate(Account $account): static
    {
        $token = 'push-active-account-'.Str::random(32);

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
            'endpoint' => 'https://push.example.com/subscription/active-test',
            'keys' => [
                'p256dh' => 'abcdefghijklmnopqrstuvwxyz123456',
                'auth' => 'abcdefghijklmnopqrstuvwxyz123456',
            ],
            'content_encoding' => 'aes128gcm',
        ];
    }

    public function test_suspended_super_admin_cannot_retrieve_public_key(): void
    {
        $admin = $this->createAccount(
            'SUPER_ADMIN',
            'SUSPENDED'
        );

        config()->set(
            'services.webpush.public_key',
            'test-vapid-public-key'
        );

        $this->authenticate($admin)
            ->getJson('/api/admin/push-public-key')
            ->assertForbidden()
            ->assertJsonPath('success', false);
    }

    public function test_deactivated_root_admin_cannot_register_subscription(): void
    {
        $admin = $this->createAccount(
            'ROOT_SUPER_ADMIN',
            'DEACTIVATED'
        );

        $this->authenticate($admin)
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

    public function test_suspended_admin_cannot_delete_existing_subscription(): void
    {
        $owner = $this->createAccount();

        $payload = $this->subscriptionPayload();
        $endpoint = $payload['endpoint'];

        $this->authenticate($owner)
            ->postJson('/api/admin/push-subscriptions', $payload)
            ->assertCreated();

        $suspendedAdmin = $this->createAccount(
            'SUPER_ADMIN',
            'SUSPENDED'
        );

        $this->authenticate($suspendedAdmin)
            ->deleteJson('/api/admin/push-subscriptions', [
                'endpoint' => $endpoint,
            ])
            ->assertForbidden()
            ->assertJsonPath('success', false);

        $this->assertDatabaseHas('admin_push_subscriptions', [
            'account_id' => $owner->id,
            'endpoint_hash' => hash('sha256', $endpoint),
        ]);
    }
}
