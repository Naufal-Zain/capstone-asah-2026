<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Transaction extends Model
{
    use HasFactory;

    protected $primaryKey = 'id_transaksi';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id_transaksi',
        'tanggal_order',
        'jam_order',
        'metode_pembayaran',
        'channel_penjualan',
        'total_bayar_transaksi',
        'user_id',
        'subtotal',
        'cash_amount',
        'change_amount',
        'payment_status',
        'qris_confirmed_at',
        'qris_confirmed_by',
        'cancel_reason',
        'cancelled_at',
        'cancelled_by',
        'notes',
    ];

    protected $appends = [
        'invoice_number',
        'total_amount',
        'payment_method',
    ];

    protected function casts(): array
    {
        return [
            'tanggal_order' => 'date:Y-m-d',
            'total_bayar_transaksi' => 'float',
            'subtotal' => 'float',
            'cash_amount' => 'float',
            'change_amount' => 'float',
            'qris_confirmed_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    // Accessors & Mutators for backward compatibility
    public function getInvoiceNumberAttribute(): ?string
    {
        return $this->attributes['id_transaksi'] ?? null;
    }

    public function setInvoiceNumberAttribute(?string $value): void
    {
        $this->attributes['id_transaksi'] = $value;
    }

    public function getTotalAmountAttribute(): float
    {
        return (float) ($this->attributes['total_bayar_transaksi'] ?? 0);
    }

    public function setTotalAmountAttribute($value): void
    {
        $this->attributes['total_bayar_transaksi'] = $value;
    }

    public function getPaymentMethodAttribute(): string
    {
        $method = $this->attributes['metode_pembayaran'] ?? 'Tunai';
        return strtolower($method) === 'qris' ? 'qris' : 'cash';
    }

    public function setPaymentMethodAttribute(string $value): void
    {
        if (strtolower($value) === 'cash' || strtolower($value) === 'tunai') {
            $this->attributes['metode_pembayaran'] = 'Tunai';
        } else {
            $this->attributes['metode_pembayaran'] = 'QRIS';
        }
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
        return $this->hasMany(TransactionItem::class, 'id_transaksi', 'id_transaksi');
    }
}
