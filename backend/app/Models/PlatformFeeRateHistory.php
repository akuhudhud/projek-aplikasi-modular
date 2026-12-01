<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PlatformFeeRateHistory extends Model
{
    protected $table = 'platform_fee_rate_histories';

    protected $primaryKey = 'history_id';

    protected $keyType = 'string';

    public $incrementing = false;

    public $timestamps = true;

    const CREATED_AT = 'created_at';

    const UPDATED_AT = null;

    protected $fillable = [
        'history_id',
        'previous_rate',
        'new_rate',
        'changed_by_account_id',
        'reason',
        'changed_at',
    ];

    protected $casts = [
        'previous_rate' => 'decimal:4',
        'new_rate' => 'decimal:4',
        'changed_at' => 'datetime',
    ];

    public function changedBy(): BelongsTo
    {
        return $this->belongsTo(
            Account::class,
            'changed_by_account_id',
            'id'
        );
    }
}
