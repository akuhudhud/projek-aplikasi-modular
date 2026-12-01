<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CreditDebt extends Model
{
    public const STATUS_OPEN = 'OPEN';

    public const STATUS_SETTLED = 'SETTLED';

    protected $table = 'credit_debts';

    protected $primaryKey = 'debt_id';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'debt_id',
        'account_id',
        'custom_delivery_id',
        'original_amount',
        'outstanding_amount',
        'currency',
        'status',
        'settled_at',
    ];

    protected $casts = [
        'original_amount' => 'decimal:2',
        'outstanding_amount' => 'decimal:2',
        'settled_at' => 'datetime',
    ];

    /** @return BelongsTo<Account, $this> */
    public function account(): BelongsTo
    {
        return $this->belongsTo(
            Account::class,
            'account_id',
            'id'
        );
    }

    /** @return BelongsTo<CustomDelivery, $this> */
    public function customDelivery(): BelongsTo
    {
        return $this->belongsTo(
            CustomDelivery::class,
            'custom_delivery_id',
            'custom_delivery_id'
        );
    }

    public function isOpen(): bool
    {
        return $this->status === self::STATUS_OPEN;
    }

    public function isSettled(): bool
    {
        return $this->status === self::STATUS_SETTLED;
    }
}
