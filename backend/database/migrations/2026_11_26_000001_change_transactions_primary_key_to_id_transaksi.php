<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            Schema::dropIfExists('transaction_items');
            Schema::dropIfExists('transactions');

            Schema::create('transactions', function (Blueprint $table) {
                $table->string('id_transaksi', 50)->primary();
                $table->date('tanggal_order');
                $table->time('jam_order');
                $table->string('metode_pembayaran', 30);
                $table->string('channel_penjualan', 50)->default('Offline');
                $table->decimal('total_bayar_transaksi', 12, 2);
                $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
                $table->decimal('subtotal', 12, 2)->default(0);
                $table->decimal('cash_amount', 12, 2)->default(0);
                $table->decimal('change_amount', 12, 2)->default(0);
                $table->string('payment_status', 20)->default('paid');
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

            Schema::create('transaction_items', function (Blueprint $table) {
                $table->id();
                $table->string('id_transaksi', 50);
                $table->string('kategori', 50);
                $table->string('nama_produk');
                $table->integer('quantity_produk');
                $table->decimal('harga_satuan_produk', 12, 2);
                $table->string('nama_topping', 100)->default('Tidak Ada');
                $table->integer('quantity_topping')->default(0);
                $table->decimal('harga_satuan_topping', 12, 2)->default(0);
                $table->decimal('total_harga_item', 12, 2);
                $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
                $table->decimal('cost_price', 12, 2)->nullable();
                $table->string('notes')->nullable();
                $table->timestamps();

                $table->foreign('id_transaksi')
                    ->references('id_transaksi')
                    ->on('transactions')
                    ->cascadeOnDelete()
                    ->cascadeOnUpdate();

                $table->index('id_transaksi');
                $table->index('nama_produk');
                $table->index('kategori');
            });

            return;
        }

        // PostgreSQL: skema berbeda dari MySQL, jadi tidak memakai ALTER versi MySQL.
        if (DB::getDriverName() === 'pgsql') {
            if (Schema::hasColumn('transaction_items', 'transaction_id')) {
                DB::statement('ALTER TABLE transaction_items DROP CONSTRAINT IF EXISTS transaction_items_transaction_id_foreign');
                DB::statement('ALTER TABLE transaction_items DROP COLUMN transaction_id');
            }

            if (Schema::hasColumn('transactions', 'id')) {
                DB::statement('ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_pkey');
                DB::statement('ALTER TABLE transactions DROP COLUMN id');
                DB::statement('ALTER TABLE transactions ADD PRIMARY KEY (id_transaksi)');
                DB::statement('ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_id_transaksi_unique');
            }

            Schema::table('transaction_items', function (Blueprint $table) {
                $table->foreign('id_transaksi')
                    ->references('id_transaksi')
                    ->on('transactions')
                    ->cascadeOnDelete()
                    ->cascadeOnUpdate();
            });

            return;
        }

        // MySQL / MariaDB: preserve existing data
        if (Schema::hasColumn('transaction_items', 'transaction_id')) {
            Schema::table('transaction_items', function (Blueprint $table) {
                $table->dropForeign(['transaction_id']);
                $table->dropIndex(['transaction_id']);
                $table->dropColumn('transaction_id');
            });
        }

        if (Schema::hasColumn('transactions', 'id')) {
            DB::statement('ALTER TABLE transactions MODIFY id BIGINT UNSIGNED NOT NULL');
            DB::statement('ALTER TABLE transactions DROP PRIMARY KEY, DROP COLUMN id');
            DB::statement('ALTER TABLE transactions ADD PRIMARY KEY (id_transaksi)');

            $hasUnique = DB::select("SHOW INDEX FROM transactions WHERE Key_name = 'transactions_id_transaksi_unique'");
            if (!empty($hasUnique)) {
                DB::statement('ALTER TABLE transactions DROP INDEX transactions_id_transaksi_unique');
            }
        }

        Schema::table('transaction_items', function (Blueprint $table) {
            $table->foreign('id_transaksi')
                ->references('id_transaksi')
                ->on('transactions')
                ->cascadeOnDelete()
                ->cascadeOnUpdate();
        });
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            return;
        }

        if (DB::getDriverName() === 'pgsql') {
            Schema::table('transaction_items', function (Blueprint $table) {
                $table->dropForeign(['id_transaksi']);
            });

            DB::statement('ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_pkey');
            DB::statement('ALTER TABLE transactions ADD COLUMN id BIGSERIAL PRIMARY KEY');
            DB::statement('ALTER TABLE transactions ADD CONSTRAINT transactions_id_transaksi_unique UNIQUE (id_transaksi)');

            Schema::table('transaction_items', function (Blueprint $table) {
                $table->foreignId('transaction_id')->nullable()->constrained()->cascadeOnDelete();
                $table->index('transaction_id');
            });

            DB::statement('UPDATE transaction_items ti SET transaction_id = t.id FROM transactions t WHERE t.id_transaksi = ti.id_transaksi');

            return;
        }

        Schema::table('transaction_items', function (Blueprint $table) {
            $table->dropForeign(['id_transaksi']);
        });

        if (!Schema::hasColumn('transactions', 'id')) {
            DB::statement('ALTER TABLE transactions DROP PRIMARY KEY');
            DB::statement('ALTER TABLE transactions ADD UNIQUE INDEX transactions_id_transaksi_unique (id_transaksi)');
            DB::statement('ALTER TABLE transactions ADD id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY FIRST');
        }

        if (!Schema::hasColumn('transaction_items', 'transaction_id')) {
            Schema::table('transaction_items', function (Blueprint $table) {
                $table->foreignId('transaction_id')->nullable()->after('id_transaksi')->constrained()->cascadeOnDelete();
                $table->index('transaction_id');
            });

            DB::statement('UPDATE transaction_items ti JOIN transactions t ON t.id_transaksi = ti.id_transaksi SET ti.transaction_id = t.id');
        }
    }
};
