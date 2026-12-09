<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('transaction_items', function (Blueprint $table) {
            $table->id();
            $table->string('id_transaksi', 50);
            $table->foreignId('transaction_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('kategori', 50);
            $table->string('nama_produk');
            $table->integer('quantity_produk');
            $table->decimal('harga_satuan_produk', 12, 2);
            $table->string('nama_topping', 100)->default('Tidak Ada');
            $table->integer('quantity_topping')->default(0);
            $table->decimal('harga_satuan_topping', 12, 2)->default(0);
            $table->decimal('total_harga_item', 12, 2);

            // Kolom pendukung relasi & audit operasional
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('cost_price', 12, 2)->nullable();
            $table->string('notes')->nullable();
            $table->timestamps();

            $table->index('id_transaksi');
            $table->index('transaction_id');
            $table->index('nama_produk');
            $table->index('kategori');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('transaction_items');
    }
};
