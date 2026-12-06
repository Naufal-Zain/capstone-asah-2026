<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AiServiceClient;
use App\Services\AiSummaryBuilder;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class AiController extends Controller
{
    public function __construct(
        private readonly AiServiceClient $ai,
        private readonly AiSummaryBuilder $summaryBuilder,
    ) {}

    public function chat(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pertanyaan' => ['required', 'string', 'max:500'],
            'periode_mulai' => ['nullable', 'date'],
            'periode_selesai' => ['nullable', 'date', 'after_or_equal:periode_mulai'],
        ]);

        $user = $request->user();
        $isAdmin = $user && $user->role === 'admin';

        [$start, $end] = $this->resolvePeriod($validated);

        // Kasir hanya boleh bertanya menu/SOP; data penjualan tidak dikirim.
        $data = $isAdmin ? $this->summaryBuilder->build($start, $end) : null;
        $riwayat = $isAdmin ? $this->summaryBuilder->dailyHistory(14) : null;

        try {
            $result = $this->ai->chat($validated['pertanyaan'], $data, $riwayat);
        } catch (RuntimeException $e) {
            Log::warning('AI chat gagal', ['error' => $e->getMessage(), 'user_id' => $user?->id]);

            return response()->json([
                'jawaban' => 'Asisten AI sedang tidak tersedia. Silakan coba beberapa saat lagi.',
                'intent' => 'tidak_dikenali',
                'confidence' => 0.0,
                'sumber' => 'template',
                'catatan' => null,
                'forecast' => null,
            ]);
        }

        return response()->json($result);
    }

    public function summary(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'periode_mulai' => ['nullable', 'date'],
            'periode_selesai' => ['nullable', 'date', 'after_or_equal:periode_mulai'],
        ]);

        [$start, $end] = $this->resolvePeriod($validated);
        $data = $this->summaryBuilder->build($start, $end);

        $cacheKey = 'ai:summary:'.$request->user()->id.':'.md5(json_encode($data));

        try {
            $result = Cache::remember(
                $cacheKey,
                now()->addMinutes(10),
                fn () => $this->ai->summary($data)
            );
        } catch (RuntimeException $e) {
            Log::warning('AI summary gagal', ['error' => $e->getMessage()]);

            return response()->json([
                'jawaban' => $this->localSummary($data)
                    ."\n\nCatatan: layanan AI sedang tidak tersedia, ringkasan ini dibuat otomatis dari data penjualan.",
                'sumber' => 'template',
                'catatan' => str($e->getMessage())->limit(200)->toString(),
            ]);
        }

        return response()->json($result);
    }

    public function forecast(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'hari' => ['nullable', 'integer', 'min:1', 'max:30'],
        ]);

        $hari = (int) ($validated['hari'] ?? 7);
        $latest = $this->summaryBuilder->latestPaidDate();
        $riwayat = $this->summaryBuilder->dailyHistory(14, $latest);

        $mulai = Carbon::tomorrow('Asia/Jakarta');
        if ($latest && $latest->copy()->addDay()->greaterThan($mulai)) {
            $mulai = $latest->copy()->addDay();
        }

        try {
            $result = $this->ai->forecast($hari, $riwayat, $mulai->toDateString());
        } catch (RuntimeException $e) {
            Log::warning('AI forecast gagal', ['error' => $e->getMessage()]);

            return response()->json([
                'model' => null,
                'mulai' => $mulai->toDateString(),
                'forecast' => [],
                'total_omzet' => 0,
                'catatan' => 'Prediksi belum tersedia karena layanan AI sedang tidak dapat dihubungi.',
            ]);
        }

        return response()->json($result);
    }

    /**
     * @return array{0: Carbon, 1: Carbon}
     */
    private function resolvePeriod(array $validated): array
    {
        // Samakan acuan dengan Insight AI: 7 hari terakhir dihitung sampai
        // tanggal transaksi terakhir, bukan sampai hari ini (bisa kosong).
        $defaultEnd = $this->summaryBuilder->latestPaidDate()
            ?? Carbon::today('Asia/Jakarta');

        $end = isset($validated['periode_selesai'])
            ? Carbon::parse($validated['periode_selesai'], 'Asia/Jakarta')->endOfDay()
            : $defaultEnd->copy()->endOfDay();

        $start = isset($validated['periode_mulai'])
            ? Carbon::parse($validated['periode_mulai'], 'Asia/Jakarta')->startOfDay()
            : $end->copy()->subDays(6)->startOfDay();

        return [$start, $end];
    }

    private function localSummary(array $data): string
    {
        $start = Carbon::parse($data['periode_mulai'])->translatedFormat('d M Y');
        $end = Carbon::parse($data['periode_selesai'])->translatedFormat('d M Y');
        $omzet = number_format($data['total_omzet'], 0, ',', '.');
        $avg = number_format($data['rata_rata_per_transaksi'], 0, ',', '.');

        $text = "Periode {$start} sampai {$end} mencatat omzet Rp{$omzet} dari "
            ."{$data['jumlah_transaksi']} transaksi lunas, "
            ."dengan rata-rata Rp{$avg} per transaksi.";

        $top = $data['produk_terlaris'][0] ?? null;
        if ($top) {
            $text .= " Produk terlaris adalah {$top['nama']} "
                ."({$top['jumlah_terjual']} porsi).";
        }

        return $text;
    }
}
