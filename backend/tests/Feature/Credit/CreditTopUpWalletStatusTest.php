<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\CreditTopUpRequest;
use App\Models\CreditWallet;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class CreditTopUpWalletStatusTest extends TestCase
{
    use RefreshDatabase;

    public function test_runner_with_suspended_wallet_cannot_submit_top_up(): void
    {
        Storage::fake('local');

        $runner = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Suspended Wallet Runner',
            'phone' => '60' . random_int(100000000, 999999999),
            'email' => Str::uuid() . '@example.com',
            'password' => 'Password1',
            'role' => 'USER',
            'status' => 'ACTIVE',
        ]);

        $token = 'credit-suspended-' . Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $runner->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        $wallet = CreditWallet::query()->create([
            'wallet_id' => (string) Str::uuid(),
            'account_id' => $runner->id,
            'balance' => '50.00',
            'currency' => 'MYR',
            'status' => CreditWallet::STATUS_SUSPENDED,
        ]);

        $response = $this->withHeader(
            'Authorization',
            'Bearer ' . $token
        )->postJson('/api/me/credit/top-ups', [
            'amount' => '100.00',
            'payment_reference' => 'SUSPENDED-WALLET-TEST',
            'proof' => UploadedFile::fake()->create(
                'payment-proof.pdf',
                100,
                'application/pdf'
            ),
        ]);

        $response
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonPath(
                'message',
                'Credit wallet is not active.'
            );

        $this->assertDatabaseCount(
            'credit_top_up_requests',
            0
        );

        $this->assertDatabaseHas('credit_wallets', [
            'wallet_id' => $wallet->wallet_id,
            'account_id' => $runner->id,
            'balance' => '50.00',
            'status' => CreditWallet::STATUS_SUSPENDED,
        ]);

        $this->assertSame(
            [],
            Storage::disk('local')->allFiles('credit-top-ups')
        );

        $this->assertDatabaseMissing('credit_top_up_requests', [
            'account_id' => $runner->id,
            'payment_reference' => 'SUSPENDED-WALLET-TEST',
        ]);
    }
}
