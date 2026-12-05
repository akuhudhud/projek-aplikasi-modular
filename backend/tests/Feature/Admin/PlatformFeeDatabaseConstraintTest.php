<?php

namespace Tests\Feature\Admin;

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\Feature\CustomDelivery\CustomDeliveryFeatureTestCase;

class PlatformFeeDatabaseConstraintTest extends CustomDeliveryFeatureTestCase
{
    public function test_platform_fee_setting_rejects_rate_above_one_hundred(): void
    {
        $this->expectException(QueryException::class);

        DB::table('platform_fee_settings')->insert([
            'setting_id' => (string) Str::uuid(),
            'setting_key' => 'INVALID_TEST',
            'fee_rate' => '100.0001',
            'updated_by_account_id' => null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function test_platform_fee_history_rejects_rate_above_one_hundred(): void
    {
        $this->expectException(QueryException::class);

        DB::table('platform_fee_rate_histories')->insert([
            'history_id' => (string) Str::uuid(),
            'previous_rate' => '20.0000',
            'new_rate' => '100.0001',
            'changed_by_account_id' => null,
            'reason' => 'Ujian had kadar.',
            'changed_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function test_custom_delivery_snapshot_rejects_rate_above_one_hundred(): void
    {
        $delivery = $this->createAwardedDelivery();

        $this->expectException(QueryException::class);

        DB::table('custom_deliveries')
            ->where('custom_delivery_id', $delivery['delivery_id'])
            ->update([
                'platform_fee_rate' => '100.0001',
            ]);
    }
}
