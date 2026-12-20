<?php

namespace Tests\Feature\Credit;

use App\Models\Account;
use App\Models\Session;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class CreditTopUpProofValidationTest extends TestCase
{
    use RefreshDatabase;

    private function createRunner(): array
    {
        $runner = Account::create([
            'id' => (string) Str::uuid(),
            'profile_name' => 'Proof Validation Runner',
            'phone' => '60' . random_int(100000000, 999999999),
            'email' => Str::uuid() . '@example.com',
            'password' => 'Password1',
            'role' => 'USER',
            'status' => 'ACTIVE',
        ]);

        $token = 'credit-proof-' . Str::random(32);

        Session::create([
            'id' => (string) Str::uuid(),
            'account_id' => $runner->id,
            'token_hash' => hash('sha256', $token),
            'created_at' => now(),
            'ended_at' => null,
        ]);

        return [
            'runner' => $runner,
            'token' => $token,
        ];
    }

    private function submitTopUp(
        string $token,
        array $payload
    ) {
        return $this->withHeader(
            'Authorization',
            'Bearer ' . $token
        )->postJson('/api/me/credit/top-ups', array_merge([
            'amount' => '50.00',
            'payment_reference' => 'PROOF-TEST-001',
        ], $payload));
    }

    public function test_top_up_requires_payment_proof(): void
    {
        Storage::fake('local');

        $data = $this->createRunner();

        $this->submitTopUp($data['token'], [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['proof']);

        $this->assertDatabaseCount(
            'credit_top_up_requests',
            0
        );

        $this->assertSame(
            [],
            Storage::disk('local')->allFiles('credit-top-ups')
        );
    }

    public function test_top_up_rejects_unsupported_proof_format(): void
    {
        Storage::fake('local');

        $data = $this->createRunner();

        $this->submitTopUp($data['token'], [
            'proof' => UploadedFile::fake()->create(
                'payment-proof.txt',
                100,
                'text/plain'
            ),
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['proof']);

        $this->assertDatabaseCount(
            'credit_top_up_requests',
            0
        );

        $this->assertSame(
            [],
            Storage::disk('local')->allFiles('credit-top-ups')
        );
    }

    public function test_top_up_rejects_proof_larger_than_five_megabytes(): void
    {
        Storage::fake('local');

        $data = $this->createRunner();

        $this->submitTopUp($data['token'], [
            'proof' => UploadedFile::fake()->create(
                'payment-proof.pdf',
                5121,
                'application/pdf'
            ),
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['proof']);

        $this->assertDatabaseCount(
            'credit_top_up_requests',
            0
        );

        $this->assertSame(
            [],
            Storage::disk('local')->allFiles('credit-top-ups')
        );
    }
}
