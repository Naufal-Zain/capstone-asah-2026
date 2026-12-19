<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class AiServiceClient
{
    private string $baseUrl;

    private ?string $apiKey;

    private int $timeout;

    public function __construct()
    {
        $this->baseUrl = rtrim((string) config('services.ai.url'), '/');
        $this->apiKey = config('services.ai.key');
        $this->timeout = (int) config('services.ai.timeout', 30);
    }

    /**
     * Kirim pertanyaan ke endpoint /ai/chat.
     */
    public function chat(string $pertanyaan, ?array $data = null, ?array $riwayat = null, string $peran = 'admin'): array
    {
        return $this->post('/ai/chat', array_filter([
            'pertanyaan' => $pertanyaan,
            'peran' => $peran,
            'data' => $data,
            'riwayat' => $riwayat,
        ], fn ($value) => $value !== null));
    }

    /**
     * Minta ringkasan naratif dari /ai/summary.
     */
    public function summary(array $data): array
    {
        return $this->post('/ai/summary', ['data' => $data]);
    }

    /**
     * Minta prediksi omzet dari /ai/forecast.
     */
    public function forecast(int $hari = 7, ?array $riwayat = null, ?string $mulai = null): array
    {
        return $this->post('/ai/forecast', array_filter([
            'hari' => $hari,
            'mulai' => $mulai,
            'riwayat' => $riwayat,
        ], fn ($value) => $value !== null));
    }

    /**
     * Tanya basis pengetahuan menu/SOP dari /ai/rag/ask.
     */
    public function ragAsk(string $pertanyaan): array
    {
        return $this->post('/ai/rag/ask', ['pertanyaan' => $pertanyaan]);
    }

    /**
     * Daftar tiket keluhan dari /ai/keluhan (khusus admin/pemilik).
     */
    public function keluhan(int $limit = 50, ?string $status = null): array
    {
        return $this->get('/ai/keluhan', array_filter([
            'limit' => $limit,
            'status' => $status,
        ], fn ($value) => $value !== null));
    }

    /**
     * Ubah status satu tiket keluhan (khusus admin/pemilik).
     */
    public function tandaiKeluhan(string $tiket, string $status = 'selesai'): array
    {
        return $this->patch('/ai/keluhan/'.rawurlencode($tiket), ['status' => $status]);
    }

    private function headers(): array
    {
        $headers = ['Accept' => 'application/json'];

        if (! empty($this->apiKey)) {
            $headers['X-API-Key'] = $this->apiKey;
        }

        return $headers;
    }

    private function get(string $path, array $query = []): array
    {
        try {
            $response = Http::baseUrl($this->baseUrl)
                ->withHeaders($this->headers())
                ->timeout($this->timeout)
                ->retry(2, 300, throw: false)
                ->get($path, $query);
        } catch (ConnectionException $e) {
            Log::error('AI Service connection error', [
                'url' => $this->baseUrl.$path,
                'error' => $e->getMessage(),
            ]);
            throw new RuntimeException('AI Service tidak dapat dihubungi.', 0, $e);
        }

        if ($response->failed()) {
            throw new RuntimeException(
                "AI Service error {$response->status()}: ".$response->body()
            );
        }

        return $response->json() ?? [];
    }

    private function post(string $path, array $payload): array
    {
        try {
            $response = Http::baseUrl($this->baseUrl)
                ->withHeaders($this->headers())
                ->timeout($this->timeout)
                ->retry(2, 300, throw: false)
                ->post($path, $payload);
        } catch (ConnectionException $e) {
            Log::error('AI Service connection error', [
                'url' => $this->baseUrl.$path,
                'error' => $e->getMessage(),
            ]);
            throw new RuntimeException('AI Service tidak dapat dihubungi.', 0, $e);
        }

        if ($response->failed()) {
            throw new RuntimeException(
                "AI Service error {$response->status()}: ".$response->body()
            );
        }

        return $response->json() ?? [];
    }

    private function patch(string $path, array $payload): array
    {
        try {
            $response = Http::baseUrl($this->baseUrl)
                ->withHeaders($this->headers())
                ->timeout($this->timeout)
                ->retry(2, 300, throw: false)
                ->patch($path, $payload);
        } catch (ConnectionException $e) {
            Log::error('AI Service connection error', [
                'url' => $this->baseUrl.$path,
                'error' => $e->getMessage(),
            ]);
            throw new RuntimeException('AI Service tidak dapat dihubungi.', 0, $e);
        }

        if ($response->failed()) {
            throw new RuntimeException(
                "AI Service error {$response->status()}: ".$response->body()
            );
        }

        return $response->json() ?? [];
    }
}
