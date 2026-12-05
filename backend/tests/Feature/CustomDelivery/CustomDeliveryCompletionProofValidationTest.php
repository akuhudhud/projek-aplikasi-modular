<?php

namespace Tests\Feature\CustomDelivery;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

class CustomDeliveryCompletionProofValidationTest extends CustomDeliveryFeatureTestCase
{
    public function test_completion_proof_is_required(): void
    {
        Storage::fake('local');

        $data = $this->createAwardedDelivery();

        $this->withHeader(
            'Authorization',
            'Bearer '.$data['runner_token']
        )->postJson(
            '/api/custom-deliveries/'.$data['delivery_id'].'/complete'
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'completion_proof',
            ]);

        $this->assertSame(
            [],
            Storage::disk('local')->allFiles(
                'custom-delivery-proofs'
            )
        );
    }

    public function test_non_image_completion_proof_is_rejected(): void
    {
        Storage::fake('local');

        $data = $this->createAwardedDelivery();

        $this->withHeader(
            'Authorization',
            'Bearer '.$data['runner_token']
        )->post(
            '/api/custom-deliveries/'.$data['delivery_id'].'/complete',
            [
                'completion_proof' => UploadedFile::fake()->create(
                    'proof.txt',
                    10,
                    'text/plain'
                ),
            ],
            [
                'Accept' => 'application/json',
            ]
        )
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'completion_proof',
            ]);

        $this->assertSame(
            [],
            Storage::disk('local')->allFiles(
                'custom-delivery-proofs'
            )
        );
    }
}
