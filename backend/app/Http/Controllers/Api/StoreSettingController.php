<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StoreSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class StoreSettingController extends Controller
{
    public function index()
    {
        $setting = StoreSetting::firstOrCreate(
            ['id' => 1],
            [
                'store_name' => 'Bacitul Pekayon',
                'address' => 'Jl. Ketapang Raya Blok DD 45 No.1',
                'phone' => '0812-9051-3224',
                'receipt_footer' => 'Terima kasih atas kunjungan Anda! Selamat menikmati hidangannya.',
            ]
        );

        return response()->json([
            'data' => $setting,
        ]);
    }

    public function update(Request $request)
    {
        $setting = StoreSetting::firstOrCreate(['id' => 1]);

        $validated = $request->validate([
            'store_name' => 'required|string|max:150',
            'address' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:50',
            'receipt_footer' => 'nullable|string|max:255',
            'qris_image' => 'nullable|image|max:2048',
        ]);

        if ($request->hasFile('qris_image')) {
            if ($setting->qris_image && Storage::disk('public')->exists($setting->qris_image)) {
                Storage::disk('public')->delete($setting->qris_image);
            }
            $setting->qris_image = $request->file('qris_image')->store('store', 'public');
        }

        $setting->store_name = $validated['store_name'];
        $setting->address = $validated['address'] ?? null;
        $setting->phone = $validated['phone'] ?? null;
        $setting->receipt_footer = $validated['receipt_footer'] ?? null;
        $setting->save();

        return response()->json([
            'message' => 'Pengaturan toko berhasil diperbarui.',
            'data' => $setting,
        ]);
    }
}
