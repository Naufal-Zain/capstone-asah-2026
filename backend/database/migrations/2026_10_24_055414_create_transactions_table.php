<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('transactions', function (Blueprint $table) {
            $table->id();
            $table->string('id_transaksi', 50)->unique();
            $table->date('tanggal_order');
            $table->time('jam_order');
            $table->string('metode_pembayaran', 30); // 'Tunai', 'QRIS'
            $table->string('channel_penjualan', 50)->default('Offline'); // 'Offline', 'GoFood', 'WhatsApp'
            $table->decimal('total_bayar_transaksi', 12, 2);

            // Kolom pendukung operasional POS & Audit
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('subtotal', 12, 2)->default(0);
            $table->decimal('cash_amount', 12, 2)->default(0);
            $table->decimal('change_amount', 12, 2)->default(0);
            $table->string('payment_status', 20)->default('paid'); // 'paid', 'unpaid', 'cancelled'
            $table->dateTime('qris_confirmed_at')->nullable();
            $table->foreignId('qris_confirmed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('cancel_reason')->nullable();
            $table->dateTime('cancelled_at')->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['tanggal_order', 'payment_status']);
            $table->index(['metode_pembayaran', 'payment_status']);
            $table->index('channel_penjualan');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('transactions');
    }
};
