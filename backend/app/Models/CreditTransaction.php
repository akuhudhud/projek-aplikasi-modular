<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CreditTransaction extends Model
{
    public const TYPE_TOP_UP = 'TOP_UP';

    public const TYPE_PLATFORM_FEE_DEBIT = 'PLATFORM_FEE_DEBIT';

    public const TYPE_DEBT_REPAYMENT = 'DEBT_REPAYMENT';

    public const TYPE_ADJUSTMENT = 'ADJUSTMENT';

    public const DIRECTION_CREDIT = 'CREDIT';

    public const DIRECTION_DEBIT = 'DEBIT';

    protected $table = 'credit_transactions';

    protected $primaryKey = 'transaction_id';

    protected $keyType = 'string';

    public $incrementing = false;

    /**
     * Internal identifiers that must not be exposed through JSON.
     *
     * @var list<string>
     */
    protected $hidden = [
        'transaction_id',
        'wallet_id',
        'account_id',
        'reference_type',
        'reference_id',
        'idempotency_key',
        'created_by_account_id',
    ];

    protected $fillable = [
        'transaction_id',
        'wallet_id',
        'account_id',
        'type',
        'direction',
        'amount',
        'balance_before',
        'balance_after',
        'currency',
        'reference_type',
        'reference_id',
        'idempotency_key',
        'description',
        'created_by_account_id',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'balance_before' => 'decimal:2',
        'balance_after' => 'decimal:2',
    ];

    /** @return BelongsTo<CreditWallet, $this> */
    public function wallet(): BelongsTo
    {
        return $this->belongsTo(
            CreditWallet::class,
            'wallet_id',
            'wallet_id'
        );
    }

    /** @return BelongsTo<Account, $this> */
    public function account(): BelongsTo
    {
        return $this->belongsTo(
            Account::class,
            'account_id',
            'id'
        );
    }

    /** @return BelongsTo<Account, $this> */
    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(
            Account::class,
            'created_by_account_id',
            'id'
        );
    }

    public function isCredit(): bool
    {
        return $this->direction === self::DIRECTION_CREDIT;
    }

    public function isDebit(): bool
    {
        return $this->direction === self::DIRECTION_DEBIT;
    }
}
