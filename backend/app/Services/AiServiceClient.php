<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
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
    public function chat(string $pertanyaan, ?array $data = null, ?array $riwayat = null): array
    {
        return $this->post('/ai/chat', array_filter([
            'pertanyaan' => $pertanyaan,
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

    private function post(string $path, array $payload): array
    {
        $headers = ['Accept' => 'application/json'];

        if (! empty($this->apiKey)) {
            $headers['X-API-Key'] = $this->apiKey;
        }

        try {
            $response = Http::baseUrl($this->baseUrl)
                ->withHeaders($headers)
                ->timeout($this->timeout)
                ->retry(2, 300, throw: false)
                ->post($path, $payload);
        } catch (ConnectionException $e) {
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
