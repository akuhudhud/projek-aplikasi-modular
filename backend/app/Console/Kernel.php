<?php

namespace App\Console;

use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Console\Kernel as ConsoleKernel;

class Kernel extends ConsoleKernel
{
    protected function schedule(Schedule $schedule): void
    {
        // Notifications: padam notifikasi melebihi 90 hari.
        $schedule->command('notifications:prune')
            ->dailyAt('02:00')
            ->withoutOverlapping();

        // Custom Delivery: cuba semula debit Platform Fee
        // bagi tugasan COMPLETED yang belum mempunyai transaksi.
        $schedule->command('custom-delivery:retry-platform-fees')
            ->everyMinute()
            ->withoutOverlapping();
    }

    protected function commands(): void
    {
        $this->load(__DIR__.'/Commands');

        require base_path('routes/console.php');
    }
}
