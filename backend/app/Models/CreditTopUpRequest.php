<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CreditTopUpRequest extends Model
{
    public const STATUS_PENDING = 'PENDING';

    public const STATUS_APPROVED = 'APPROVED';

    public const STATUS_REJECTED = 'REJECTED';

    public const PAYMENT_METHOD_MANUAL_TRANSFER = 'MANUAL_TRANSFER';

    protected $table = 'credit_top_up_requests';

    protected $primaryKey = 'top_up_id';

    protected $keyType = 'string';

    public $incrementing = false;

    /**
     * Internal fields that must not be exposed through JSON serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'proof_path',
        'account_id',
        'wallet_id',
        'reviewed_by_account_id',
        'credit_transaction_id',
    ];

    protected $fillable = [
        'top_up_id',
        'account_id',
        'wallet_id',
        'reference_code',
        'amount',
        'currency',
        'payment_method',
        'payment_reference',
        'proof_path',
        'status',
        'rejection_reason',
        'reviewed_by_account_id',
        'reviewed_at',
        'credit_transaction_id',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'reviewed_at' => 'datetime',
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
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(
            Account::class,
            'reviewed_by_account_id',
            'id'
        );
    }

    /** @return BelongsTo<CreditTransaction, $this> */
    public function creditTransaction(): BelongsTo
    {
        return $this->belongsTo(
            CreditTransaction::class,
            'credit_transaction_id',
            'transaction_id'
        );
    }

    public function isPending(): bool
    {
        return $this->status === self::STATUS_PENDING;
    }

    public function isApproved(): bool
    {
        return $this->status === self::STATUS_APPROVED;
    }

    public function isRejected(): bool
    {
        return $this->status === self::STATUS_REJECTED;
    }
}
