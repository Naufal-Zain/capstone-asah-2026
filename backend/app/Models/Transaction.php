<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Transaction extends Model
{
    use HasFactory;

    protected $fillable = [
        'invoice_number',
        'user_id',
        'subtotal',
        'total_amount',
        'payment_method',
        'payment_status',
        'cash_amount',
        'change_amount',
        'qris_confirmed_at',
        'qris_confirmed_by',
        'cancel_reason',
        'cancelled_at',
        'cancelled_by',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'subtotal' => 'float',
            'total_amount' => 'float',
            'cash_amount' => 'float',
            'change_amount' => 'float',
            'qris_confirmed_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function qrisConfirmer()
    {
        return $this->belongsTo(User::class, 'qris_confirmed_by');
    }

    public function canceller()
    {
        return $this->belongsTo(User::class, 'cancelled_by');
    }

    public function items()
    {
        return $this->hasMany(TransactionItem::class);
    }
}
