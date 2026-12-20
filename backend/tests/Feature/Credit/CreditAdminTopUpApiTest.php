<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\AccountPermission;
use App\Models\CreditTopUpRequest;
use App\Models\Session;
use App\Services\CreditTopUpService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class CreditAdminTopUpApiTest extends TestCase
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
        $token = 'credit-admin-'.Str::random(24);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $account->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return $token;
    }

    private function grantPermission(
        Account $account,
        string $permission
    ): void {
        AccountPermission::create([
            'account_id' => $account->id,
            'permission_key' => $permission,
        ]);
    }

    private function createTopUp(
        Account $runner,
        string $amount,
        string $proofPath
    ): CreditTopUpRequest {
        return app(CreditTopUpService::class)->createRequest(
            $runner->id,
            $amount,
            $proofPath,
            'BANK-TEST-REF'
        );
    }

    public function test_admin_top_up_directory_requires_authentication(): void
    {
        $this->getJson('/api/admin/credit/top-ups')
            ->assertUnauthorized();
    }

    public function test_root_admin_can_view_pending_top_ups(): void
    {
        $runner = $this->createAccount(
            'Pending Runner',
            'pending-runner@example.com'
        );

        $root = $this->createAccount(
            'Credit Directory Root',
            'credit-directory-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $topUp = $this->createTopUp(
            $runner,
            '35.00',
            'credit-top-ups/pending.pdf'
        );

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/credit/top-ups')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.items.0.top_up_id',
                $topUp->top_up_id
            )
            ->assertJsonPath(
                'data.items.0.account.profile_name',
                'Pending Runner'
            );
    }

    public function test_admin_can_filter_top_ups_by_status(): void
    {
        $runner = $this->createAccount(
            'Status Filter Runner',
            'status-filter-runner@example.com'
        );

        $root = $this->createAccount(
            'Status Filter Root',
            'status-filter-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $pending = $this->createTopUp(
            $runner,
            '20.00',
            'credit-top-ups/pending-filter.pdf'
        );

        $approved = $this->createTopUp(
            $runner,
            '30.00',
            'credit-top-ups/approved-filter.pdf'
        );

        app(CreditTopUpService::class)->approve(
            $approved->top_up_id,
            $root
        );

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/credit/top-ups?status=PENDING')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.items.0.top_up_id',
                $pending->top_up_id
            );

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/credit/top-ups?status=APPROVED')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath(
                'data.items.0.top_up_id',
                $approved->top_up_id
            );

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/credit/top-ups?status=ALL')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 2);
    }

    public function test_admin_top_up_directory_rejects_invalid_status(): void
    {
        $root = $this->createAccount(
            'Invalid Status Root',
            'invalid-status-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/credit/top-ups?status=INVALID')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['status']);
    }

    public function test_admin_top_up_directory_supports_pagination(): void
    {
        $runner = $this->createAccount(
            'Pagination Runner',
            'pagination-runner@example.com'
        );

        $root = $this->createAccount(
            'Pagination Root',
            'pagination-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        for ($index = 1; $index <= 12; $index++) {
            $this->createTopUp(
                $runner,
                '10.00',
                'credit-top-ups/page-'.$index.'.pdf'
            );
        }

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/credit/top-ups?per_page=5&page=2')
            ->assertOk()
            ->assertJsonPath('data.pagination.current_page', 2)
            ->assertJsonPath('data.pagination.per_page', 5)
            ->assertJsonPath('data.pagination.total', 12)
            ->assertJsonCount(5, 'data.items');
    }

    public function test_admin_can_view_payment_proof(): void
    {
        Storage::fake('local');

        $runner = $this->createAccount(
            'Proof Runner',
            'proof-runner@example.com'
        );

        $root = $this->createAccount(
            'Proof Root',
            'proof-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $proofPath = 'credit-top-ups/proof-test.pdf';

        Storage::disk('local')->put(
            $proofPath,
            '%PDF-1.4 test payment proof'
        );

        $topUp = $this->createTopUp(
            $runner,
            '45.00',
            $proofPath
        );

        $token = $this->authenticate($root);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->get(
            '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/proof'
        );

        $response->assertOk();

        $this->assertStringContainsString(
            'application/pdf',
            (string) $response->headers->get('content-type')
        );
    }

    public function test_admin_cannot_view_missing_payment_proof(): void
    {
        Storage::fake('local');

        $runner = $this->createAccount(
            'Missing Proof Runner',
            'missing-proof-runner@example.com'
        );

        $root = $this->createAccount(
            'Missing Proof Root',
            'missing-proof-root@example.com',
            'ROOT_SUPER_ADMIN'
        );

        $topUp = $this->createTopUp(
            $runner,
            '15.00',
            'credit-top-ups/not-found.pdf'
        );

        $token = $this->authenticate($root);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->get(
                '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/proof'
            )
            ->assertNotFound();
    }

    public function test_super_admin_with_permission_can_view_top_ups(): void
    {
        $admin = $this->createAccount(
            'Credit Review Admin',
            'credit-review-admin@example.com',
            'SUPER_ADMIN'
        );

        $this->grantPermission(
            $admin,
            'credit.topups.review'
        );

        $token = $this->authenticate($admin);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/credit/top-ups')
            ->assertOk()
            ->assertJsonPath('success', true);
    }

    public function test_super_admin_without_permission_cannot_view_top_ups(): void
    {
        $admin = $this->createAccount(
            'Restricted Credit Admin',
            'restricted-credit-admin@example.com',
            'SUPER_ADMIN'
        );

        $token = $this->authenticate($admin);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/admin/credit/top-ups')
            ->assertForbidden();
    }

    public function test_super_admin_with_permission_can_view_payment_proof(): void
    {
        Storage::fake('local');

        $runner = $this->createAccount(
            'Permission Proof Runner',
            'permission-proof-runner@example.com'
        );

        $admin = $this->createAccount(
            'Permission Proof Admin',
            'permission-proof-admin@example.com',
            'SUPER_ADMIN'
        );

        $this->grantPermission(
            $admin,
            'credit.topups.review'
        );

        $proofPath = 'credit-top-ups/permission-proof.pdf';

        Storage::disk('local')->put(
            $proofPath,
            '%PDF-1.4 permission proof test'
        );

        $topUp = $this->createTopUp(
            $runner,
            '25.00',
            $proofPath
        );

        $token = $this->authenticate($admin);

        $response = $this->withHeader(
            'Authorization',
            'Bearer '.$token
        )->get(
            '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/proof'
        );

        $response->assertOk();

        $this->assertStringContainsString(
            'application/pdf',
            (string) $response->headers->get('content-type')
        );
    }

    public function test_super_admin_without_permission_cannot_view_payment_proof(): void
    {
        Storage::fake('local');

        $runner = $this->createAccount(
            'Restricted Proof Runner',
            'restricted-proof-runner@example.com'
        );

        $admin = $this->createAccount(
            'Restricted Proof Admin',
            'restricted-proof-admin@example.com',
            'SUPER_ADMIN'
        );

        $proofPath = 'credit-top-ups/restricted-proof.pdf';

        Storage::disk('local')->put(
            $proofPath,
            '%PDF-1.4 restricted proof test'
        );

        $topUp = $this->createTopUp(
            $runner,
            '25.00',
            $proofPath
        );

        $token = $this->authenticate($admin);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->get(
                '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/proof'
            )
            ->assertForbidden();
    }

    public function test_regular_user_cannot_view_top_up_proof(): void
    {
        $runner = $this->createAccount(
            'Unauthorized Proof Runner',
            'unauthorized-proof-runner@example.com'
        );

        $user = $this->createAccount(
            'Unauthorized Proof User',
            'unauthorized-proof-user@example.com'
        );

        $topUp = $this->createTopUp(
            $runner,
            '10.00',
            'credit-top-ups/private-proof.pdf'
        );

        $token = $this->authenticate($user);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->get(
                '/api/admin/credit/top-ups/'.$topUp->top_up_id.'/proof'
            )
            ->assertForbidden();
    }
}
