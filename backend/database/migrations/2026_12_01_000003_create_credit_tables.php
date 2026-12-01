<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('credit_wallets', function (Blueprint $table) {
            $table->uuid('wallet_id')->primary();

            $table->foreignUuid('account_id')
                ->unique()
                ->constrained('accounts', 'id')
                ->cascadeOnDelete();

            // Baki boleh negatif.
            $table->decimal('balance', 12, 2)->default(0.00);

            $table->string('currency', 3)->default('MYR');
            $table->string('status', 20)->default('ACTIVE');

            $table->timestamps();

            $table->index('status');
        });

        Schema::create('credit_transactions', function (Blueprint $table) {
            $table->uuid('transaction_id')->primary();

            $table->foreignUuid('wallet_id')
                ->constrained('credit_wallets', 'wallet_id')
                ->restrictOnDelete();

            $table->foreignUuid('account_id')
                ->constrained('accounts', 'id')
                ->restrictOnDelete();

            $table->string('type', 40);
            $table->string('direction', 10);

            $table->decimal('amount', 12, 2);
            $table->decimal('balance_before', 12, 2);
            $table->decimal('balance_after', 12, 2);

            $table->string('currency', 3)->default('MYR');

            $table->string('reference_type', 50)->nullable();
            $table->string('reference_id', 100)->nullable();

            $table->string('idempotency_key', 150)
                ->nullable()
                ->unique();

            $table->string('description')->nullable();

            $table->foreignUuid('created_by_account_id')
                ->nullable()
                ->constrained('accounts', 'id')
                ->nullOnDelete();

            $table->timestamps();

            $table->index(['account_id', 'created_at']);
            $table->index(['wallet_id', 'created_at']);
            $table->index(['reference_type', 'reference_id']);
            $table->index('type');
        });

        Schema::create('credit_top_up_requests', function (Blueprint $table) {
            $table->uuid('top_up_id')->primary();

            $table->foreignUuid('account_id')
                ->constrained('accounts', 'id')
                ->restrictOnDelete();

            $table->foreignUuid('wallet_id')
                ->constrained('credit_wallets', 'wallet_id')
                ->restrictOnDelete();

            $table->string('reference_code', 50)->unique();

            $table->decimal('amount', 12, 2);
            $table->string('currency', 3)->default('MYR');

            $table->string('payment_method', 30)
                ->default('MANUAL_TRANSFER');

            $table->string('payment_reference', 100)->nullable();
            $table->string('proof_path')->nullable();

            $table->string('status', 20)->default('PENDING');

            $table->text('rejection_reason')->nullable();

            $table->foreignUuid('reviewed_by_account_id')
                ->nullable()
                ->constrained('accounts', 'id')
                ->nullOnDelete();

            $table->timestamp('reviewed_at')->nullable();

            $table->uuid('credit_transaction_id')
                ->nullable()
                ->unique();

            $table->timestamps();

            $table->index(['account_id', 'status']);
            $table->index(['status', 'created_at']);

            $table->foreign('credit_transaction_id')
                ->references('transaction_id')
                ->on('credit_transactions')
                ->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('credit_top_up_requests');
        Schema::dropIfExists('credit_transactions');
        Schema::dropIfExists('credit_wallets');
    }
};
