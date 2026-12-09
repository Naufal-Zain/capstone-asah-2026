<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TransactionItem extends Model
{
    use HasFactory;

    protected $fillable = [
        'id_transaksi',
        'kategori',
        'nama_produk',
        'quantity_produk',
        'harga_satuan_produk',
        'nama_topping',
        'quantity_topping',
        'harga_satuan_topping',
        'total_harga_item',
        'product_id',
        'cost_price',
        'notes',
    ];

    protected $appends = [
        'product_name',
        'quantity',
        'price',
        'subtotal',
    ];

    protected function casts(): array
    {
        return [
            'quantity_produk' => 'integer',
            'harga_satuan_produk' => 'float',
            'quantity_topping' => 'integer',
            'harga_satuan_topping' => 'float',
            'total_harga_item' => 'float',
            'cost_price' => 'float',
        ];
    }

    // Accessors & Mutators for backward compatibility
    public function getProductNameAttribute(): ?string
    {
        // Query agregat sering memakai alias `nama_produk as product_name`.
        // Utamakan alias tersebut agar hasil selectRaw tidak tertimpa null.
        return $this->attributes['product_name']
            ?? $this->attributes['nama_produk']
            ?? null;
    }

    public function setProductNameAttribute(?string $value): void
    {
        $this->attributes['nama_produk'] = $value;
    }

    public function getQuantityAttribute(): int
    {
        return (int) ($this->attributes['quantity_produk'] ?? 0);
    }

    public function setQuantityAttribute($value): void
    {
        $this->attributes['quantity_produk'] = (int) $value;
    }

    public function getPriceAttribute(): float
    {
        return (float) ($this->attributes['harga_satuan_produk'] ?? 0);
    }

    public function setPriceAttribute($value): void
    {
        $this->attributes['harga_satuan_produk'] = (float) $value;
    }

    public function getSubtotalAttribute(): float
    {
        return (float) ($this->attributes['total_harga_item'] ?? 0);
    }

    public function setSubtotalAttribute($value): void
    {
        $this->attributes['total_harga_item'] = (float) $value;
    }

    public function transaction()
    {
        return $this->belongsTo(Transaction::class, 'id_transaksi', 'id_transaksi');
    }

    public function product()
    {
        return $this->belongsTo(Product::class);
    }
}
