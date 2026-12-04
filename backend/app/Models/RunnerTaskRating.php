<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RunnerTaskRating extends Model
{
    protected $table = 'runner_task_ratings';

    protected $primaryKey = 'rating_id';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'rating_id',
        'custom_delivery_id',
        'customer_account_id',
        'runner_account_id',
        'rating',
        'review',
    ];

    protected function casts(): array
    {
        return [
            'rating' => 'integer',
        ];
    }

    /**
     * Custom Delivery yang dinilai.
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
     * Pelanggan yang memberikan penilaian.
     *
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
     * Runner yang dinilai.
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
