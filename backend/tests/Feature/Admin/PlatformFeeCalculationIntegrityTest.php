<?php

namespace Tests\Feature\Admin;

use App\Services\PlatformFeeService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use InvalidArgumentException;
use Tests\TestCase;

class PlatformFeeCalculationIntegrityTest extends TestCase
{
    use RefreshDatabase;

    private function service(): PlatformFeeService
    {
        return app(PlatformFeeService::class);
    }

    public function test_platform_fee_calculates_exact_amounts_in_sen(): void
    {
        $result = $this->service()->calculateBreakdown(
            '10.03',
            '20.0000'
        );

        $this->assertSame('10.03', $result['quotation_amount']);
        $this->assertSame('20.0000', $result['fee_rate']);
        $this->assertSame('2.01', $result['platform_fee']);
        $this->assertSame('12.04', $result['customer_total']);
    }

    public function test_zero_percent_fee_is_supported(): void
    {
        $result = $this->service()->calculateBreakdown(
            '100.00',
            '0.0000'
        );

        $this->assertSame('0.00', $result['platform_fee']);
        $this->assertSame('100.00', $result['customer_total']);
    }

    public function test_one_hundred_percent_fee_is_supported(): void
    {
        $result = $this->service()->calculateBreakdown(
            '10.00',
            '100.0000'
        );

        $this->assertSame('10.00', $result['platform_fee']);
        $this->assertSame('20.00', $result['customer_total']);
    }

    public function test_quotation_amount_must_be_greater_than_zero(): void
    {
        $this->expectException(InvalidArgumentException::class);

        $this->service()->calculateBreakdown('0.00', '20.0000');
    }

    public function test_negative_quotation_amount_is_rejected(): void
    {
        $this->expectException(InvalidArgumentException::class);

        $this->service()->calculateBreakdown('-10.00', '20.0000');
    }

    public function test_platform_fee_above_one_hundred_percent_is_rejected(): void
    {
        $this->expectException(InvalidArgumentException::class);

        $this->service()->calculateBreakdown('10.00', '100.0001');
    }

    public function test_platform_fee_with_more_than_four_decimal_places_is_rejected(): void
    {
        $this->expectException(InvalidArgumentException::class);

        $this->service()->calculateBreakdown('10.00', '20.00001');
    }

    public function test_quotation_with_more_than_two_decimal_places_is_rejected(): void
    {
        $this->expectException(InvalidArgumentException::class);

        $this->service()->calculateBreakdown('10.001', '20.0000');
    }

    public function test_customer_total_overflow_is_rejected(): void
    {
        $this->expectException(InvalidArgumentException::class);

        $this->service()->calculateBreakdown(
            '9999999999.99',
            '100.0000'
        );
    }
}
