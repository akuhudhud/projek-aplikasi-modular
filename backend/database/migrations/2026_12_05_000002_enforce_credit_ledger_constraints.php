<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement("
            ALTER TABLE credit_transactions
            ADD CONSTRAINT credit_transactions_amount_positive_check
            CHECK (amount > 0)
        ");

        DB::statement("
            ALTER TABLE credit_transactions
            ADD CONSTRAINT credit_transactions_direction_check
            CHECK (direction IN ('CREDIT', 'DEBIT'))
        ");

        DB::statement("
            ALTER TABLE credit_transactions
            ADD CONSTRAINT credit_transactions_balance_math_check
            CHECK (
                (
                    direction = 'CREDIT'
                    AND balance_after = balance_before + amount
                )
                OR
                (
                    direction = 'DEBIT'
                    AND balance_after = balance_before - amount
                )
            )
        ");

        DB::statement("
            ALTER TABLE credit_top_up_requests
            ADD CONSTRAINT credit_top_up_amount_positive_check
            CHECK (amount > 0)
        ");
    }

    public function down(): void
    {
        DB::statement("
            ALTER TABLE credit_top_up_requests
            DROP CHECK credit_top_up_amount_positive_check
        ");

        DB::statement("
            ALTER TABLE credit_transactions
            DROP CHECK credit_transactions_balance_math_check
        ");

        DB::statement("
            ALTER TABLE credit_transactions
            DROP CHECK credit_transactions_direction_check
        ");

        DB::statement("
            ALTER TABLE credit_transactions
            DROP CHECK credit_transactions_amount_positive_check
        ");
    }
};
