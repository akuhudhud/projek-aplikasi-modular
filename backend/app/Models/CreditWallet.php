<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CreditWallet extends Model
{
    public const STATUS_ACTIVE = 'ACTIVE';

    public const STATUS_SUSPENDED = 'SUSPENDED';

    protected $table = 'credit_wallets';

    protected $primaryKey = 'wallet_id';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'wallet_id',
        'account_id',
        'balance',
        'currency',
        'status',
    ];

    protected $casts = [
        'balance' => 'decimal:2',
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

    /** @return HasMany<CreditTransaction, $this> */
    public function transactions(): HasMany
    {
        return $this->hasMany(
            CreditTransaction::class,
            'wallet_id',
            'wallet_id'
        );
    }

    /** @return HasMany<CreditTopUpRequest, $this> */
    public function topUpRequests(): HasMany
    {
        return $this->hasMany(
            CreditTopUpRequest::class,
            'wallet_id',
            'wallet_id'
        );
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }
}
