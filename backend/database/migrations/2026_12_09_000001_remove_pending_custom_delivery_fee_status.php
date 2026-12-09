<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Rekod lama yang masih PENDING dikembalikan kepada NOT_DUE.
        // Debit boleh dicuba semula tanpa mewujudkan status tunggakan.
        DB::table('custom_deliveries')
            ->where('fee_debit_status', 'PENDING')
            ->update([
                'fee_debit_status' => 'NOT_DUE',
            ]);

        // Buang constraint lama yang membenarkan PENDING.
        DB::statement("
            ALTER TABLE custom_deliveries
            DROP CHECK custom_deliveries_fee_status_check
        ");

        // Hanya dua status dibenarkan.
        DB::statement("
            ALTER TABLE custom_deliveries
            ADD CONSTRAINT custom_deliveries_fee_status_check
            CHECK (
                fee_debit_status IN (
                    'NOT_DUE',
                    'DEBITED'
                )
            )
        ");
    }

    public function down(): void
    {
        DB::statement("
            ALTER TABLE custom_deliveries
            DROP CHECK custom_deliveries_fee_status_check
        ");

        // Rollback mengembalikan constraint asal.
        DB::statement("
            ALTER TABLE custom_deliveries
            ADD CONSTRAINT custom_deliveries_fee_status_check
            CHECK (
                fee_debit_status IN (
                    'NOT_DUE',
                    'PENDING',
                    'DEBITED'
                )
            )
        ");
    }
};
