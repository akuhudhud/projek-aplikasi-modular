<?php

namespace Tests\Feature\CustomDelivery;

use App\Models\CustomDelivery;
use App\Models\RunnerTaskRating;
use Illuminate\Support\Str;

class CustomDeliveryRatingVisibilityTest extends CustomDeliveryFeatureTestCase
{
    private function createRating(array $data): RunnerTaskRating
    {
        return RunnerTaskRating::query()->create([
            'rating_id' => (string) Str::uuid(),
            'custom_delivery_id' => $data['delivery_id'],
            'customer_account_id' => $data['customer_account_id'],
            'runner_account_id' => $data['runner_account_id'],
            'rating' => 5,
            'review' => 'Penghantaran sangat baik.',
        ]);
    }

    public function test_customer_can_view_rating_on_completed_delivery_detail(): void
    {
        $data = $this->createAwardedDelivery();

        $this->createRating($data);

        $delivery = CustomDelivery::query()
            ->findOrFail($data['delivery_id']);

        $delivery->update([
            'status' => CustomDelivery::STATUS_COMPLETED,
            'completed_at' => now(),
        ]);

        $this->withHeader(
            'Authorization',
            'Bearer '.$data['customer_token']
        )->getJson(
            '/api/custom-deliveries/'.$data['delivery_id']
        )
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.rating.rating',
                5
            )
            ->assertJsonPath(
                'data.custom_delivery.rating.review',
                'Penghantaran sangat baik.'
            );
    }

    public function test_runner_cannot_view_customer_rating_on_delivery_detail(): void
    {
        $data = $this->createAwardedDelivery();

        $this->createRating($data);

        $delivery = CustomDelivery::query()
            ->findOrFail($data['delivery_id']);

        $delivery->update([
            'status' => CustomDelivery::STATUS_COMPLETED,
            'completed_at' => now(),
        ]);

        $this->withHeader(
            'Authorization',
            'Bearer '.$data['runner_token']
        )->getJson(
            '/api/custom-deliveries/'.$data['delivery_id']
        )
            ->assertOk()
            ->assertJsonPath(
                'data.custom_delivery.rating',
                null
            );
    }

    public function test_customer_delivery_list_does_not_load_rating_relationship(): void
    {
        $data = $this->createAwardedDelivery();

        $this->createRating($data);

        $delivery = CustomDelivery::query()
            ->findOrFail($data['delivery_id']);

        $delivery->update([
            'status' => CustomDelivery::STATUS_COMPLETED,
            'completed_at' => now(),
        ]);

        $this->withHeader(
            'Authorization',
            'Bearer '.$data['customer_token']
        )->getJson('/api/custom-deliveries')
            ->assertOk()
            ->assertJsonPath(
                'data.custom_deliveries.0.custom_delivery_id',
                $data['delivery_id']
            )
            ->assertJsonPath(
                'data.custom_deliveries.0.rating',
                null
            );
    }
}
