<?php

namespace App\Services;

use App\Models\Account;
use App\Models\CustomDelivery;
use App\Models\PlatformFeeRateHistory;
use App\Models\PlatformFeeSetting;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;
use RuntimeException;

class PlatformFeeService
{
    private const SETTING_KEY = 'DEFAULT';

    private const DEFAULT_RATE = '20.0000';

    private const MAX_RATE_UNITS = 1000000;

    private const RATE_DIVISOR = 1000000;

    public function __construct(
        private readonly AdminPermissionService $permissions
    ) {
    }

    /**
     * Get the current Platform Fee setting.
     *
     * Creates the default 20% setting if it does not exist.
     */
    public function getCurrentSetting(): PlatformFeeSetting
    {
        return DB::transaction(function (): PlatformFeeSetting {
            $now = now();

            $inserted = DB::table('platform_fee_settings')
                ->insertOrIgnore([
                    'setting_id' => (string) Str::uuid(),
                    'setting_key' => self::SETTING_KEY,
                    'fee_rate' => self::DEFAULT_RATE,
                    'updated_by_account_id' => null,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

            if ($inserted === 1) {
                PlatformFeeRateHistory::create([
                    'history_id' => (string) Str::uuid(),
                    'previous_rate' => null,
                    'new_rate' => self::DEFAULT_RATE,
                    'changed_by_account_id' => null,
                    'reason' => 'Kadar permulaan sistem',
                    'changed_at' => $now,
                ]);
            }

            return PlatformFeeSetting::query()
                ->where('setting_key', self::SETTING_KEY)
                ->lockForUpdate()
                ->firstOrFail();
        });
    }

    /**
     * Return the current fee rate as a decimal string.
     */
    public function getCurrentRate(): string
    {
        return $this->getCurrentSetting()->fee_rate;
    }

    /**
     * Calculate the fee and customer total.
     *
     * All calculations use integer sen.
     *
     * @return array{
     *     quotation_amount: string,
     *     fee_rate: string,
     *     platform_fee: string,
     *     customer_total: string
     * }
     */
    public function calculateBreakdown(
        string $quotationAmount,
        ?string $feeRate = null
    ): array {
        $quotationSen = $this->decimalToMinorUnits($quotationAmount);

        if ($quotationSen <= 0) {
            throw new InvalidArgumentException(
                'Quotation amount must be greater than zero.'
            );
        }

        $rate = $feeRate ?? $this->getCurrentRate();
        $rateUnits = $this->rateToUnits($rate);

        $feeSen = intdiv(
            ($quotationSen * $rateUnits) + 500000,
            self::RATE_DIVISOR
        );

        $totalSen = $quotationSen + $feeSen;

        return [
            'quotation_amount' => $this->minorUnitsToDecimal(
                $quotationSen
            ),
            'fee_rate' => $this->formatRate($rateUnits),
            'platform_fee' => $this->minorUnitsToDecimal($feeSen),
            'customer_total' => $this->minorUnitsToDecimal($totalSen),
        ];
    }

    /**
     * Save the current Platform Fee snapshot to a Custom Delivery.
     *
     * Call this inside the same database transaction as the Award
     * operation so the quotation and fee snapshot are committed together.
     *
     * @return array{
     *     quotation_amount: string,
     *     fee_rate: string,
     *     platform_fee: string,
     *     customer_total: string
     * }
     */
    public function snapshotForAward(
        CustomDelivery $delivery,
        string $quotationAmount
    ): array {
        $setting = PlatformFeeSetting::query()
            ->where('setting_key', self::SETTING_KEY)
            ->lockForUpdate()
            ->first();

        if (!$setting) {
            $setting = $this->getCurrentSetting();
        }

        $breakdown = $this->calculateBreakdown(
            $quotationAmount,
            $setting->fee_rate
        );

        $delivery->platform_fee_rate = $breakdown['fee_rate'];
        $delivery->platform_fee_amount = $breakdown['platform_fee'];
        $delivery->customer_total = $breakdown['customer_total'];
        $delivery->fee_debit_status = 'NOT_DUE';

        $delivery->save();

        return $breakdown;
    }

    /**
     * Update the Platform Fee rate.
     *
     * ROOT_SUPER_ADMIN is always allowed.
     * SUPER_ADMIN requires platform_fee.manage permission.
     */
    public function updateRate(
        Account $actor,
        string $newRate,
        ?string $reason = null
    ): PlatformFeeSetting {
        if (!$this->permissions->allows(
            $actor,
            'platform_fee.manage'
        )) {
            throw new RuntimeException(
                'You are not authorised to manage Platform Fee.'
            );
        }

        $newRateUnits = $this->rateToUnits($newRate);
        $normalisedRate = $this->formatRate($newRateUnits);

        return DB::transaction(function () use (
            $actor,
            $normalisedRate,
            $newRateUnits,
            $reason
        ): PlatformFeeSetting {
            $setting = $this->getCurrentSetting();

            $setting = PlatformFeeSetting::query()
                ->where('setting_key', self::SETTING_KEY)
                ->lockForUpdate()
                ->firstOrFail();

            $previousRate = $setting->fee_rate;
            $previousRateUnits = $this->rateToUnits($previousRate);

            if ($previousRateUnits === $newRateUnits) {
                return $setting;
            }

            $now = now();

            $setting->fee_rate = $normalisedRate;
            $setting->updated_by_account_id = $actor->id;
            $setting->save();

            PlatformFeeRateHistory::create([
                'history_id' => (string) Str::uuid(),
                'previous_rate' => $previousRate,
                'new_rate' => $normalisedRate,
                'changed_by_account_id' => $actor->id,
                'reason' => $reason,
                'changed_at' => $now,
            ]);

            return $setting->refresh();
        });
    }

    /**
     * Return the rate change history.
     */
    public function history(int $limit = 50)
    {
        $limit = max(1, min($limit, 200));

        return PlatformFeeRateHistory::query()
            ->with('changedBy:id,profile_name,role')
            ->orderByDesc('changed_at')
            ->limit($limit)
            ->get();
    }

    /**
     * Convert a MYR decimal amount into integer sen.
     */
    private function decimalToMinorUnits(string $amount): int
    {
        $amount = trim($amount);

        if (!preg_match('/^\d{1,10}(?:\.\d{1,2})?$/', $amount)) {
            throw new InvalidArgumentException(
                'Invalid monetary amount.'
            );
        }

        [$whole, $fraction] = array_pad(
            explode('.', $amount, 2),
            2,
            '0'
        );

        $fraction = str_pad($fraction, 2, '0');

        return ((int) $whole * 100) + (int) $fraction;
    }

    /**
     * Convert integer sen into a two-decimal MYR string.
     */
    private function minorUnitsToDecimal(int $amount): string
    {
        if ($amount < 0) {
            throw new InvalidArgumentException(
                'Amount cannot be negative.'
            );
        }

        return intdiv($amount, 100)
            . '.'
            . str_pad((string) ($amount % 100), 2, '0', STR_PAD_LEFT);
    }

    /**
     * Convert a percentage rate into integer units.
     *
     * Example:
     * 20.0000 = 200000
     *  1.5000 = 15000
     * 100.0000 = 1000000
     */
    private function rateToUnits(string $rate): int
    {
        $rate = trim($rate);

        if (!preg_match('/^\d{1,3}(?:\.\d{1,4})?$/', $rate)) {
            throw new InvalidArgumentException(
                'Invalid Platform Fee rate.'
            );
        }

        [$whole, $fraction] = array_pad(
            explode('.', $rate, 2),
            2,
            '0'
        );

        $fraction = str_pad($fraction, 4, '0');

        $units = ((int) $whole * 10000) + (int) $fraction;

        if ($units > self::MAX_RATE_UNITS) {
            throw new InvalidArgumentException(
                'Platform Fee rate cannot exceed 100%.'
            );
        }

        return $units;
    }

    /**
     * Format integer rate units into four decimal places.
     */
    private function formatRate(int $units): string
    {
        return intdiv($units, 10000)
            . '.'
            . str_pad(
                (string) ($units % 10000),
                4,
                '0',
                STR_PAD_LEFT
            );
    }
}
