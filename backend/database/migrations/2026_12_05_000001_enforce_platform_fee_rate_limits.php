<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement("
            ALTER TABLE platform_fee_settings
            ADD CONSTRAINT platform_fee_settings_rate_range_check
            CHECK (fee_rate >= 0 AND fee_rate <= 100)
        ");

        DB::statement("
            ALTER TABLE platform_fee_rate_histories
            ADD CONSTRAINT platform_fee_history_rate_range_check
            CHECK (
                new_rate >= 0
                AND new_rate <= 100
                AND (
                    previous_rate IS NULL
                    OR (
                        previous_rate >= 0
                        AND previous_rate <= 100
                    )
                )
            )
        ");

        DB::statement("
            ALTER TABLE custom_deliveries
            ADD CONSTRAINT custom_deliveries_fee_rate_range_check
            CHECK (
                platform_fee_rate IS NULL
                OR (
                    platform_fee_rate >= 0
                    AND platform_fee_rate <= 100
                )
            )
        ");
    }

    public function down(): void
    {
        DB::statement("
            ALTER TABLE custom_deliveries
            DROP CHECK custom_deliveries_fee_rate_range_check
        ");

        DB::statement("
            ALTER TABLE platform_fee_rate_histories
            DROP CHECK platform_fee_history_rate_range_check
        ");

        DB::statement("
            ALTER TABLE platform_fee_settings
            DROP CHECK platform_fee_settings_rate_range_check
        ");
    }
};
