<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PlatformFeeSetting extends Model
{
    protected $table = 'platform_fee_settings';

    protected $primaryKey = 'setting_id';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'setting_id',
        'setting_key',
        'fee_rate',
        'updated_by_account_id',
    ];

    protected $casts = [
        'fee_rate' => 'decimal:4',
    ];

    public function updatedBy(): BelongsTo
    {
        return $this->belongsTo(
            Account::class,
            'updated_by_account_id',
            'id'
        );
    }
}
