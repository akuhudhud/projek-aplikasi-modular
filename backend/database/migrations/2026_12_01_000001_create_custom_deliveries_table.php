<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('custom_deliveries', function (Blueprint $table) {
            // Satu ID digunakan dari penciptaan sehingga selesai.
            $table->uuid('custom_delivery_id')->primary();

            // Pemilik pesanan.
            $table->uuid('customer_account_id');

            // Runner sasaran, jika pesanan dihantar kepada runner tertentu.
            $table->uuid('target_runner_account_id')->nullable();

            // Runner yang menerima quotation.
            $table->uuid('assigned_runner_account_id')->nullable();

            // Asal pesanan.
            $table->string('source_type', 32)->default('customer_app');

            // v0.4.8 hanya menyokong PICKUP_DELIVERY.
            $table->string('task_class', 32)->default('PICKUP_DELIVERY');

            $table->text('description');

            // Snapshot lokasi semasa pesanan dibuat.
            $table->json('pickup_location_snapshot');
            $table->json('delivery_location_snapshot');

            // Lifecycle Custom Delivery.
            $table->string('status', 32)->default('OPEN');

            $table->uuid('winning_quotation_id')->nullable();

            $table->timestamp('expires_at')->nullable();
            $table->timestamp('awarded_at')->nullable();
            $table->timestamp('assigned_at')->nullable();
            $table->timestamp('started_at')->nullable();

            // Bukti ketibaan Runner.
            $table->timestamp('arrived_at')->nullable();
            $table->decimal('arrival_latitude', 10, 7)->nullable();
            $table->decimal('arrival_longitude', 10, 7)->nullable();

            // Bukti tugasan selesai.
            $table->timestamp('completed_at')->nullable();
            $table->string('completion_proof_path', 512)->nullable();

            $table->timestamp('cancelled_at')->nullable();

            // Snapshot Platform Fee ketika Award.
            // Contoh: quotation RM10, fee rate 20%, fee RM2.
            $table->decimal('platform_fee_rate', 7, 4)->nullable();
            $table->decimal('platform_fee_amount', 12, 2)->nullable();
            $table->decimal('customer_total', 12, 2)->nullable();

            // Status potongan fee daripada Credit Runner.
            $table->string('fee_debit_status', 24)->default('NOT_DUE');
            $table->timestamp('fee_debited_at')->nullable();

            $table->timestamps();

            $table->foreign(
                'customer_account_id',
                'custom_deliveries_customer_fk'
            )
                ->references('id')
                ->on('accounts')
                ->restrictOnDelete();

            $table->foreign(
                'target_runner_account_id',
                'custom_deliveries_target_runner_fk'
            )
                ->references('id')
                ->on('accounts')
                ->restrictOnDelete();

            $table->foreign(
                'assigned_runner_account_id',
                'custom_deliveries_assigned_runner_fk'
            )
                ->references('id')
                ->on('accounts')
                ->restrictOnDelete();

            $table->index(
                ['customer_account_id', 'status', 'created_at'],
                'custom_deliveries_customer_status_idx'
            );

            $table->index(
                ['assigned_runner_account_id', 'status'],
                'custom_deliveries_runner_status_idx'
            );

            $table->index(
                ['status', 'created_at'],
                'custom_deliveries_status_created_idx'
            );

            $table->index(
                ['target_runner_account_id', 'status'],
                'custom_deliveries_target_status_idx'
            );

            $table->index(
                'winning_quotation_id',
                'custom_deliveries_winning_quote_idx'
            );
        });

        // Hanya Pickup & Delivery dibenarkan dalam v0.4.8.
        DB::statement("
            ALTER TABLE custom_deliveries
            ADD CONSTRAINT custom_deliveries_task_class_check
            CHECK (task_class = 'PICKUP_DELIVERY')
        ");

        // Pastikan nilai kewangan tidak negatif.
        DB::statement("
            ALTER TABLE custom_deliveries
            ADD CONSTRAINT custom_deliveries_fee_values_check
            CHECK (
                (platform_fee_rate IS NULL OR platform_fee_rate >= 0)
                AND
                (platform_fee_amount IS NULL OR platform_fee_amount >= 0)
                AND
                (customer_total IS NULL OR customer_total >= 0)
            )
        ");

        DB::statement("
            ALTER TABLE custom_deliveries
            ADD CONSTRAINT custom_deliveries_fee_status_check
            CHECK (
                fee_debit_status IN (
                    'NOT_DUE',
                    'PENDING',
                    'DEBITED',
                    'DEBT'
                )
            )
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('custom_deliveries');
    }
};
