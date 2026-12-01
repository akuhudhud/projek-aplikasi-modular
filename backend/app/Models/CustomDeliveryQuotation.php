<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CustomDeliveryQuotation extends Model
{
    public const STATUS_SUBMITTED = 'SUBMITTED';

    public const STATUS_ACCEPTED = 'ACCEPTED';

    public const STATUS_NOT_SELECTED = 'NOT_SELECTED';

    public const STATUS_WITHDRAWN = 'WITHDRAWN';

    public const STATUS_EXPIRED = 'EXPIRED';

    protected $table = 'custom_delivery_quotations';

    protected $primaryKey = 'quotation_id';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'quotation_id',
        'custom_delivery_id',
        'runner_account_id',
        'amount',
        'currency',
        'message',
        'status',
        'expires_at',
        'accepted_at',
        'withdrawn_at',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'expires_at' => 'datetime',
            'accepted_at' => 'datetime',
            'withdrawn_at' => 'datetime',
        ];
    }

    /**
     * Custom Delivery yang menerima quotation ini.
     *
     * @return BelongsTo<CustomDelivery, $this>
     */
    public function customDelivery(): BelongsTo
    {
        return $this->belongsTo(
            CustomDelivery::class,
            'custom_delivery_id',
            'custom_delivery_id'
        );
    }

    /**
     * Runner yang menghantar quotation.
     *
     * @return BelongsTo<Account, $this>
     */
    public function runner(): BelongsTo
    {
        return $this->belongsTo(
            Account::class,
            'runner_account_id',
            'id'
        );
    }
}
