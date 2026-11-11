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
            ->latest('created_at');

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('invoice_number', 'like', "%{$search}%")
                    ->orWhere('notes', 'like', "%{$search}%");
            });
        }

        if ($request->filled('payment_status') && $request->payment_status !== 'all') {
            $query->where('payment_status', $request->payment_status);
        }

        if ($request->filled('payment_method') && $request->payment_method !== 'all') {
            $query->where('payment_method', $request->payment_method);
        }

        if ($request->filled('start_date')) {
            $query->whereDate('created_at', '>=', $request->start_date);
        }

        if ($request->filled('end_date')) {
            $query->whereDate('created_at', '<=', $request->end_date);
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
        ])->findOrFail($id);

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
            'payment_method' => 'required|in:cash,qris',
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
                    'product_name' => $product->name,
                    'price' => $product->price,
                    'cost_price' => $product->cost_price,
                    'quantity' => $qty,
                    'subtotal' => $itemSubtotal,
                    'notes' => $item['notes'] ?? null,
                ];
            }

            $totalAmount = $calculatedSubtotal;

            // 3. Payment verification
            $paymentMethod = $validated['payment_method'];
            $cashAmount = 0;
            $changeAmount = 0;
            $qrisConfirmedAt = null;
            $qrisConfirmedBy = null;

            if ($paymentMethod === 'cash') {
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
                $qrisConfirmedAt = Carbon::now('Asia/Jakarta');
                $qrisConfirmedBy = $user->id;
            }

            // 4. Generate unique sequential invoice number TR-YYYYMMDD-XXXX
            $todayStr = Carbon::now('Asia/Jakarta')->format('Ymd');
            $countToday = Transaction::whereDate('created_at', Carbon::today('Asia/Jakarta'))->lockForUpdate()->count();
            $sequence = str_pad($countToday + 1, 4, '0', STR_PAD_LEFT);
            $invoiceNumber = "TR-{$todayStr}-{$sequence}";

            // Guarantee uniqueness in rare collision
            while (Transaction::where('invoice_number', $invoiceNumber)->exists()) {
                $countToday++;
                $sequence = str_pad($countToday + 1, 4, '0', STR_PAD_LEFT);
                $invoiceNumber = "TR-{$todayStr}-{$sequence}";
            }

            // 5. Create Transaction record
            $transaction = Transaction::create([
                'invoice_number' => $invoiceNumber,
                'user_id' => $user->id,
                'subtotal' => $calculatedSubtotal,
                'total_amount' => $totalAmount,
                'payment_method' => $paymentMethod,
                'payment_status' => 'paid',
                'cash_amount' => $cashAmount,
                'change_amount' => $changeAmount,
                'qris_confirmed_at' => $qrisConfirmedAt,
                'qris_confirmed_by' => $qrisConfirmedBy,
                'notes' => $validated['notes'] ?? null,
            ]);

            // 6. Create Transaction Items
            foreach ($itemsData as $itemData) {
                $itemData['transaction_id'] = $transaction->id;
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

        $transaction = Transaction::with('items')->findOrFail($id);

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
