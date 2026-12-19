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
        $peran = $isAdmin ? 'admin' : 'kasir';

        try {
            $result = $this->ai->chat($validated['pertanyaan'], $data, $riwayat, $peran);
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

        // Pertahanan berlapis: AI Service sudah menolak, tetapi backend tetap
        // tidak boleh meneruskan angka penjualan/prediksi ke akun kasir.
        if (! $isAdmin) {
            $result = $this->batasiChatKasir($result);
        }

        return response()->json($result);
    }

    /**
     * Buang jawaban penjualan/prediksi untuk akun kasir, walau AI Service
     * (versi lama atau salah konfigurasi) mengembalikannya.
     */
    private function batasiChatKasir(array $result): array
    {
        $bocor = ($result['intent'] ?? null) === 'tanya_penjualan'
            || ! empty($result['forecast']);

        if (! $bocor) {
            $result['forecast'] = null;

            return $result;
        }

        return [
            'jawaban' => 'Data penjualan dan prediksi hanya bisa diakses pemilik usaha. '
                .'Untuk panduan input transaksi, menu, atau kendala aplikasi, silakan tanyakan di sini.',
            'intent' => 'tanya_penjualan',
            'confidence' => $result['confidence'] ?? 0.0,
            'sumber' => 'ditolak',
            'catatan' => 'dibatasi oleh peran kasir',
            'forecast' => null,
            'tiket' => null,
        ];
    }

    public function summary(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'periode_mulai' => ['nullable', 'date'],
            'periode_selesai' => ['nullable', 'date', 'after_or_equal:periode_mulai'],
        ]);

        [$start, $end] = $this->resolvePeriod($validated);
        $data = $this->attachForecast($this->summaryBuilder->build($start, $end));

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
        $mulai = $this->forecastStart();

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
     * Daftar tiket keluhan untuk pemilik usaha (khusus admin).
     * Keluhan dibuat otomatis oleh /ai/chat saat intent=keluhan; penggunanya
     * kasir/admin, bukan akun pelanggan.
     */
    public function keluhan(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'limit' => ['nullable', 'integer', 'min:1', 'max:200'],
            'status' => ['nullable', 'in:baru,selesai'],
        ]);

        try {
            return response()->json($this->ai->keluhan(
                (int) ($validated['limit'] ?? 50),
                $validated['status'] ?? null,
            ));
        } catch (RuntimeException $e) {
            Log::warning('AI keluhan gagal', ['error' => $e->getMessage()]);

            return response()->json([
                'jumlah' => 0,
                'keluhan' => [],
                'catatan' => 'Daftar keluhan belum tersedia karena layanan AI tidak dapat dihubungi.',
            ]);
        }
    }

    /**
     * Tandai satu tiket keluhan selesai/baru (khusus admin).
     */
    public function selesaikanKeluhan(Request $request, string $tiket): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'in:baru,selesai'],
        ]);

        try {
            return response()->json($this->ai->tandaiKeluhan(
                $tiket,
                $validated['status'] ?? 'selesai',
            ));
        } catch (RuntimeException $e) {
            $status = str_starts_with($e->getMessage(), 'AI Service error 404:') ? 404 : 503;
            Log::warning('AI keluhan gagal diubah', ['error' => $e->getMessage(), 'tiket' => $tiket]);

            return response()->json([
                'message' => $status === 404
                    ? "Tiket {$tiket} tidak ditemukan."
                    : 'Status keluhan belum dapat diubah karena layanan AI tidak dapat dihubungi.',
            ], $status);
        }
    }

    /**
     * Lampirkan prediksi 7 hari ke payload summary agar Insight AI tidak
     * menjawab "prediksi belum tersedia". Kegagalan model tidak memblokir
     * ringkasan penjualan.
     */
    private function attachForecast(array $data): array
    {
        $latest = $this->summaryBuilder->latestPaidDate();
        if ($latest === null) {
            return $data;
        }

        try {
            $hasil = $this->ai->forecast(
                7,
                $this->summaryBuilder->dailyHistory(14, $latest),
                $this->forecastStart()->toDateString(),
            );
        } catch (RuntimeException $e) {
            Log::warning('AI forecast untuk summary gagal', ['error' => $e->getMessage()]);

            return $data;
        }

        $data['prediksi_7_hari'] = array_map(fn (array $row) => [
            'tanggal' => (string) $row['tanggal'],
            'hari' => $row['hari'] ?? null,
            'omzet' => (int) round((float) ($row['prediksi_omzet'] ?? 0)),
            'estimasi_transaksi' => isset($row['estimasi_transaksi'])
                ? (int) $row['estimasi_transaksi']
                : null,
            'estimasi_porsi' => isset($row['estimasi_porsi'])
                ? (int) $row['estimasi_porsi']
                : null,
        ], $hasil['forecast'] ?? []);

        if (! empty($hasil['model'])) {
            $data['model_prediksi'] = [
                'nama_model' => (string) $hasil['model']['nama_model'],
                'mape' => isset($hasil['model']['mape'])
                    ? (float) $hasil['model']['mape']
                    : null,
                'mae' => isset($hasil['model']['mae'])
                    ? (int) round((float) $hasil['model']['mae'])
                    : null,
            ];
        }

        return $data;
    }

    private function forecastStart(): Carbon
    {
        $latest = $this->summaryBuilder->latestPaidDate();
        $mulai = Carbon::tomorrow('Asia/Jakarta');

        if ($latest && $latest->copy()->addDay()->greaterThan($mulai)) {
            $mulai = $latest->copy()->addDay();
        }

        return $mulai;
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
