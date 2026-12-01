<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('custom_delivery_quotations', function (Blueprint $table) {
            $table->uuid('quotation_id')->primary();

            $table->uuid('custom_delivery_id');
            $table->uuid('runner_account_id');

            // Nilai quotation daripada Runner, sebelum Platform Fee.
            $table->decimal('amount', 12, 2);
            $table->char('currency', 3)->default('MYR');

            $table->text('message')->nullable();

            $table->string('status', 32)->default('SUBMITTED');

            $table->timestamp('expires_at')->nullable();
            $table->timestamp('accepted_at')->nullable();
            $table->timestamp('withdrawn_at')->nullable();

            $table->timestamps();

            $table->foreign(
                'custom_delivery_id',
                'custom_delivery_quotes_delivery_fk'
            )
                ->references('custom_delivery_id')
                ->on('custom_deliveries')
                ->restrictOnDelete();

            $table->foreign(
                'runner_account_id',
                'custom_delivery_quotes_runner_fk'
            )
                ->references('id')
                ->on('accounts')
                ->restrictOnDelete();

            // Diperlukan untuk memastikan quotation yang dipilih
            // benar-benar milik Custom Delivery berkenaan.
            $table->unique(
                ['custom_delivery_id', 'quotation_id'],
                'custom_delivery_quotes_delivery_quote_unique'
            );

            $table->index(
                ['custom_delivery_id', 'status', 'created_at'],
                'custom_delivery_quotes_delivery_status_idx'
            );

            $table->index(
                ['runner_account_id', 'status', 'created_at'],
                'custom_delivery_quotes_runner_status_idx'
            );

            $table->index(
                ['status', 'expires_at'],
                'custom_delivery_quotes_status_expiry_idx'
            );
        });

        // Pastikan nilai quotation positif.
        \Illuminate\Support\Facades\DB::statement("
            ALTER TABLE custom_delivery_quotations
            ADD CONSTRAINT custom_delivery_quotes_amount_check
            CHECK (amount > 0)
        ");

        // Winning quotation mesti datang daripada Custom Delivery
        // yang sama, bukan quotation milik pesanan lain.
        Schema::table('custom_deliveries', function (Blueprint $table) {
            $table->foreign(
                ['custom_delivery_id', 'winning_quotation_id'],
                'custom_deliveries_winning_quote_fk'
            )
                ->references(['custom_delivery_id', 'quotation_id'])
                ->on('custom_delivery_quotations')
                ->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('custom_deliveries', function (Blueprint $table) {
            $table->dropForeign(
                'custom_deliveries_winning_quote_fk'
            );
        });

        Schema::dropIfExists('custom_delivery_quotations');
    }
};
