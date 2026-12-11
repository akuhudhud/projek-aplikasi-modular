<?php

namespace App\Console\Commands;

use App\Models\CreditTransaction;
use App\Models\CustomDelivery;
use App\Services\CreditWalletService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Throwable;

class RetryCustomDeliveryPlatformFees extends Command
{
    protected $signature = 'custom-delivery:retry-platform-fees';

    protected $description =
        'Retry Platform Fee deductions for completed Custom Deliveries.';

    public function handle(CreditWalletService $creditWalletService): int
    {
        $processed = 0;
        $succeeded = 0;
        $failed = 0;

        CustomDelivery::query()
            ->where('status', CustomDelivery::STATUS_COMPLETED)
            ->where(function ($query): void {
                $query->whereNull('platform_fee_amount')
                    ->orWhere('platform_fee_amount', '>', 0);
            })
            ->whereNotExists(function ($query): void {
                $query->selectRaw('1')
                    ->from('credit_transactions')
                    ->whereColumn(
                        'credit_transactions.reference_id',
                        'custom_deliveries.custom_delivery_id'
                    )
                    ->where(
                        'credit_transactions.idempotency_key',
                        DB::raw(
                            "CONCAT('platform-fee:', custom_deliveries.custom_delivery_id)"
                        )
                    );
            })
            ->chunkById(
                100,
                function ($deliveries) use (
                    $creditWalletService,
                    &$processed,
                    &$succeeded,
                    &$failed
                ): void {
                    foreach ($deliveries as $delivery) {
                        $processed++;

                        try {
                            $creditWalletService->debitPlatformFee(
                                $delivery->custom_delivery_id
                            );

                            $succeeded++;
                        } catch (Throwable $exception) {
                            $failed++;

                            report($exception);
                        }
                    }
                },
                'custom_delivery_id',
                'custom_delivery_id'
            );

        $this->info("Diproses: {$processed}");
        $this->info("Berjaya: {$succeeded}");
        $this->info("Gagal: {$failed}");

        return self::SUCCESS;
    }
}
