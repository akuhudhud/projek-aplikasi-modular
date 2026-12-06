<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class CustomDelivery extends Model
{
    public const STATUS_OPEN = 'OPEN';
    public const STATUS_AWARDED = 'AWARDED';
    public const STATUS_ASSIGNED = 'ASSIGNED';

    public const STATUS_TO_PICKUP = 'TO_PICKUP';
    public const STATUS_ARRIVED_PICKUP = 'ARRIVED_PICKUP';
    public const STATUS_TO_DROP = 'TO_DROP';
    public const STATUS_ARRIVED_DROP = 'ARRIVED_DROP';

    public const STATUS_COMPLETED = 'COMPLETED';
    public const STATUS_CANCELLED = 'CANCELLED';
    public const STATUS_EXPIRED = 'EXPIRED';

    public const TASK_CLASS_PICKUP_DELIVERY = 'PICKUP_DELIVERY';
    public const SOURCE_CUSTOMER_APP = 'customer_app';

    public const FEE_DEBIT_NOT_DUE = 'NOT_DUE';
    public const FEE_DEBIT_PENDING = 'PENDING';
    public const FEE_DEBITED = 'DEBITED';

    protected $table = 'custom_deliveries';

    protected $primaryKey = 'custom_delivery_id';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'custom_delivery_id',
        'customer_account_id',
        'target_runner_account_id',
        'assigned_runner_account_id',
        'source_type',
        'task_class',
        'description',
        'pickup_location_snapshot',
        'delivery_location_snapshot',
        'status',
        'winning_quotation_id',
        'expires_at',
        'awarded_at',
        'assigned_at',
        'started_at',
        'pickup_arrived_at',
        'pickup_latitude',
        'pickup_longitude',
        'picked_up_at',
        'drop_arrived_at',
        'drop_latitude',
        'drop_longitude',
        'completed_at',
        'completion_proof_path',
        'cancelled_at',
        'platform_fee_rate',
        'platform_fee_amount',
        'customer_total',
        'fee_debit_status',
        'fee_debited_at',
    ];

    protected function casts(): array
    {
        return [
            'pickup_location_snapshot' => 'array',
            'delivery_location_snapshot' => 'array',
            'expires_at' => 'datetime',
            'awarded_at' => 'datetime',
            'assigned_at' => 'datetime',
            'started_at' => 'datetime',
            'pickup_arrived_at' => 'datetime',
            'pickup_latitude' => 'decimal:7',
            'pickup_longitude' => 'decimal:7',
            'picked_up_at' => 'datetime',
            'drop_arrived_at' => 'datetime',
            'drop_latitude' => 'decimal:7',
            'drop_longitude' => 'decimal:7',
            'completed_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'fee_debited_at' => 'datetime',
            'platform_fee_rate' => 'decimal:4',
            'platform_fee_amount' => 'decimal:2',
            'customer_total' => 'decimal:2',
        ];
    }

    /**
     * @return BelongsTo<Account, $this>
     */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(
            Account::class,
            'customer_account_id',
            'id'
        );
    }

    /**
     * @return BelongsTo<Account, $this>
     */
    public function targetRunner(): BelongsTo
    {
        return $this->belongsTo(
            Account::class,
            'target_runner_account_id',
            'id'
        );
    }

    /**
     * @return BelongsTo<Account, $this>
     */
    public function assignedRunner(): BelongsTo
    {
        return $this->belongsTo(
            Account::class,
            'assigned_runner_account_id',
            'id'
        );
    }

    /**
     * @return HasMany<CustomDeliveryQuotation, $this>
     */
    public function quotations(): HasMany
    {
        return $this->hasMany(
            CustomDeliveryQuotation::class,
            'custom_delivery_id',
            'custom_delivery_id'
        );
    }

    /**
     * @return HasOne<RunnerTaskRating, $this>
     */
    public function rating(): HasOne
    {
        return $this->hasOne(
            RunnerTaskRating::class,
            'custom_delivery_id',
            'custom_delivery_id'
        );
    }

    /**
     * @return BelongsTo<CustomDeliveryQuotation, $this>
     */
    public function winningQuotation(): BelongsTo
    {
        return $this->belongsTo(
            CustomDeliveryQuotation::class,
            'winning_quotation_id',
            'quotation_id'
        );
    }

    public function isCompleted(): bool
    {
        return $this->status === self::STATUS_COMPLETED;
    }

    public function isAwarded(): bool
    {
        return $this->awarded_at !== null;
    }

    public function isFeeDebited(): bool
    {
        return $this->fee_debit_status === self::FEE_DEBITED;
    }

    public function isInPickupJourney(): bool
    {
        return $this->status === self::STATUS_TO_PICKUP;
    }

    public function hasArrivedAtPickup(): bool
    {
        return $this->status === self::STATUS_ARRIVED_PICKUP;
    }

    public function isInDropJourney(): bool
    {
        return $this->status === self::STATUS_TO_DROP;
    }

    public function hasArrivedAtDrop(): bool
    {
        return $this->status === self::STATUS_ARRIVED_DROP;
    }
}
