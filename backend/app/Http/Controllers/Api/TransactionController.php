<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\StoreSetting;
use App\Models\Transaction;
use App\Models\TransactionItem;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class TransactionController extends Controller
{
    public function index(Request $request)
    {
        $query = Transaction::with(['user:id,name,role', 'items'])
            ->orderByDesc('tanggal_order')
            ->orderByDesc('jam_order')
            ->orderByDesc('id');

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('id_transaksi', 'like', "%{$search}%")
                    ->orWhere('channel_penjualan', 'like', "%{$search}%")
                    ->orWhere('notes', 'like', "%{$search}%");
            });
        }

        if ($request->filled('payment_status') && $request->payment_status !== 'all') {
            $query->where('payment_status', $request->payment_status);
        }

        if ($request->filled('payment_method') && $request->payment_method !== 'all') {
            $method = strtolower($request->payment_method);
            if ($method === 'cash' || $method === 'tunai') {
                $query->whereIn('metode_pembayaran', ['Tunai', 'cash']);
            } elseif ($method === 'qris') {
                $query->whereIn('metode_pembayaran', ['QRIS', 'qris']);
            } else {
                $query->where('metode_pembayaran', $request->payment_method);
            }
        }

        if ($request->filled('channel_penjualan') && $request->channel_penjualan !== 'all') {
            $query->where('channel_penjualan', $request->channel_penjualan);
        }

        if ($request->filled('start_date')) {
            $query->where('tanggal_order', '>=', $request->start_date);
        }

        if ($request->filled('end_date')) {
            $query->where('tanggal_order', '<=', $request->end_date);
        }

        $perPage = (int) $request->input('per_page', 20);
        $transactions = $query->paginate($perPage);

        return response()->json($transactions);
    }

    public function show($id)
    {
        $transaction = Transaction::with([
            'user:id,name,email,role',
            'qrisConfirmer:id,name',
            'canceller:id,name',
            'items.product:id,category_id,name',
        ])->where('id', $id)
          ->orWhere('id_transaksi', $id)
          ->firstOrFail();

        $storeSetting = StoreSetting::first();

        return response()->json([
            'data' => $transaction,
            'store' => $storeSetting,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|exists:products,id',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.notes' => 'nullable|string|max:255',
            'payment_method' => 'required|string|in:cash,qris,Tunai,QRIS',
            'channel_penjualan' => 'nullable|string|in:Offline,GoFood,WhatsApp',
            'cash_amount' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string|max:500',
        ]);

        $user = $request->user();

        return DB::transaction(function () use ($validated, $user) {
            // 1. Fetch products and lock for safety
            $productIds = collect($validated['items'])->pluck('product_id')->unique();
            $products = Product::whereIn('id', $productIds)->lockForUpdate()->get()->keyBy('id');

            // 2. Validate menu availability & calculate totals
            $calculatedSubtotal = 0;
            $itemsData = [];

            foreach ($validated['items'] as $item) {
                $product = $products->get($item['product_id']);

                if (!$product) {
                    throw ValidationException::withMessages([
                        'items' => ["Produk dengan ID {$item['product_id']} tidak ditemukan."],
                    ]);
                }

                if (!$product->is_available) {
                    throw ValidationException::withMessages([
                        'items' => ["Menu '{$product->name}' sedang habis dan tidak dapat dipesan."],
                    ]);
                }

                $qty = (int) $item['quantity'];
                $itemSubtotal = $product->price * $qty;
                $calculatedSubtotal += $itemSubtotal;

                $itemsData[] = [
                    'product_id' => $product->id,
                    'kategori' => $product->category?->name ?? 'Makanan',
                    'nama_produk' => $product->name,
                    'quantity_produk' => $qty,
                    'harga_satuan_produk' => $product->price,
                    'nama_topping' => 'Tidak Ada',
                    'quantity_topping' => 0,
                    'harga_satuan_topping' => 0,
                    'total_harga_item' => $itemSubtotal,
                    'cost_price' => $product->cost_price,
                    'notes' => $item['notes'] ?? null,
                ];
            }

            $totalAmount = $calculatedSubtotal;

            // 3. Payment verification
            $methodInput = strtolower($validated['payment_method']);
            $isCash = in_array($methodInput, ['cash', 'tunai']);
            $metodePembayaran = $isCash ? 'Tunai' : 'QRIS';
            $channelPenjualan = $validated['channel_penjualan'] ?? 'Offline';

            $cashAmount = 0;
            $changeAmount = 0;
            $now = Carbon::now('Asia/Jakarta');
            $qrisConfirmedAt = null;
            $qrisConfirmedBy = null;

            if ($isCash) {
                $cashAmount = (float) ($validated['cash_amount'] ?? 0);
                if ($cashAmount < $totalAmount) {
                    throw ValidationException::withMessages([
                        'cash_amount' => [
                            "Uang tunai yang diterima (Rp " . number_format($cashAmount, 0, ',', '.') .
                            ") kurang dari total tagihan (Rp " . number_format($totalAmount, 0, ',', '.') . ").",
                        ],
                    ]);
                }
                $changeAmount = $cashAmount - $totalAmount;
            } else {
                // QRIS statis confirmed manually by cashier
                $cashAmount = $totalAmount;
                $changeAmount = 0;
                $qrisConfirmedAt = $now;
                $qrisConfirmedBy = $user->id;
            }

            // 4. Generate unique TRX sequential ID
            $lastTrx = Transaction::where('id_transaksi', 'like', 'TRX%')->orderByDesc('id')->value('id_transaksi');
            $nextNum = 1;
            if ($lastTrx && preg_match('/TRX0*(\d+)/', $lastTrx, $m)) {
                $nextNum = ((int) $m[1]) + 1;
            }
            $idTransaksi = 'TRX' . str_pad($nextNum, 5, '0', STR_PAD_LEFT);

            while (Transaction::where('id_transaksi', $idTransaksi)->exists()) {
                $nextNum++;
                $idTransaksi = 'TRX' . str_pad($nextNum, 5, '0', STR_PAD_LEFT);
            }

            // 5. Create Transaction record
            $transaction = Transaction::create([
                'id_transaksi' => $idTransaksi,
                'tanggal_order' => $now->toDateString(),
                'jam_order' => $now->toTimeString(),
                'metode_pembayaran' => $metodePembayaran,
                'channel_penjualan' => $channelPenjualan,
                'total_bayar_transaksi' => $totalAmount,
                'user_id' => $user->id,
                'subtotal' => $calculatedSubtotal,
                'cash_amount' => $cashAmount,
                'change_amount' => $changeAmount,
                'payment_status' => 'paid',
                'qris_confirmed_at' => $qrisConfirmedAt,
                'qris_confirmed_by' => $qrisConfirmedBy,
                'notes' => $validated['notes'] ?? null,
            ]);

            // 6. Create Transaction Items
            foreach ($itemsData as $itemData) {
                $itemData['transaction_id'] = $transaction->id;
                $itemData['id_transaksi'] = $transaction->id_transaksi;
                TransactionItem::create($itemData);
            }

            $transaction->load(['items', 'user:id,name,role']);
            $store = StoreSetting::first();

            return response()->json([
                'message' => 'Transaksi berhasil diproses.',
                'data' => $transaction,
                'store' => $store,
            ], 201);
        });
    }

    public function cancel(Request $request, $id)
    {
        $validated = $request->validate([
            'reason' => 'required|string|max:500',
        ]);

        $transaction = Transaction::with('items')
            ->where('id', $id)
            ->orWhere('id_transaksi', $id)
            ->firstOrFail();

        if ($transaction->payment_status === 'cancelled') {
            return response()->json([
                'message' => 'Transaksi ini sudah berstatus dibatalkan sebelumnya.',
            ], 422);
        }

        $user = $request->user();

        $transaction->update([
            'payment_status' => 'cancelled',
            'cancel_reason' => $validated['reason'],
            'cancelled_at' => Carbon::now('Asia/Jakarta'),
            'cancelled_by' => $user->id,
        ]);

        $transaction->load(['user:id,name', 'canceller:id,name', 'items']);

        return response()->json([
            'message' => 'Transaksi berhasil dibatalkan dan dikeluarkan dari omzet penjualan.',
            'data' => $transaction,
        ]);
    }
}
