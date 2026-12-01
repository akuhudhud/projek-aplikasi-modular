<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('platform_fee_settings', function (Blueprint $table) {
            $table->uuid('setting_id')->primary();

            // Satu rekod konfigurasi semasa sahaja.
            $table->string('setting_key', 50)->unique()
                ->default('DEFAULT');

            // Kadar dalam peratus. Contoh 20.0000 bermaksud 20%.
            $table->decimal('fee_rate', 7, 4)->default(20.0000);

            $table->foreignUuid('updated_by_account_id')
                ->nullable()
                ->constrained('accounts', 'id')
                ->nullOnDelete();

            $table->timestamps();
        });

        DB::statement("
            ALTER TABLE platform_fee_settings
            ADD CONSTRAINT platform_fee_settings_rate_check
            CHECK (fee_rate >= 0)
        ");

        Schema::create('platform_fee_rate_histories', function (Blueprint $table) {
            $table->uuid('history_id')->primary();

            $table->decimal('previous_rate', 7, 4)->nullable();
            $table->decimal('new_rate', 7, 4);

            $table->foreignUuid('changed_by_account_id')
                ->nullable()
                ->constrained('accounts', 'id')
                ->nullOnDelete();

            $table->string('reason', 500)->nullable();

            $table->timestamp('changed_at');

            $table->timestamps();

            $table->index('changed_at');
            $table->index('changed_by_account_id');
        });

        DB::statement("
            ALTER TABLE platform_fee_rate_histories
            ADD CONSTRAINT platform_fee_history_rate_check
            CHECK (
                new_rate >= 0
                AND (
                    previous_rate IS NULL
                    OR previous_rate >= 0
                )
            )
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_fee_rate_histories');
        Schema::dropIfExists('platform_fee_settings');
    }
};
