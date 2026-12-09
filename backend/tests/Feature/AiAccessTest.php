<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AiAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();

        Http::fake([
            '*/ai/forecast' => Http::response([
                'model' => ['nama_model' => 'Linear Regression'],
                'mulai' => '2026-12-06',
                'forecast' => [
                    [
                        'tanggal' => '2026-12-06',
                        'hari' => 'Minggu',
                        'prediksi_omzet' => 1500000,
                        'estimasi_transaksi' => 20,
                    ],
                ],
                'total_omzet' => 1500000,
                'catatan' => null,
            ]),
            '*/ai/summary' => Http::response([
                'jawaban' => 'Ringkasan penjualan dari layanan AI.',
                'sumber' => 'llm',
                'catatan' => null,
            ]),
            '*/ai/chat' => Http::response([
                'jawaban' => 'Harga Paket 22K Rp22.000.',
                'intent' => 'tanya_produk',
                'confidence' => 0.9,
                'sumber' => 'llm',
                'catatan' => null,
                'forecast' => null,
            ]),
        ]);
    }

    public function test_cashier_cannot_access_summary_and_forecast(): void
    {
        $cashier = User::where('email', 'kasir@basoaci.com')->firstOrFail();

        $this->actingAs($cashier, 'api')
            ->postJson('/api/ai/summary')
            ->assertStatus(403);

        $this->actingAs($cashier, 'api')
            ->postJson('/api/ai/forecast')
            ->assertStatus(403);
    }

    public function test_cashier_chat_does_not_send_sales_data(): void
    {
        $cashier = User::where('email', 'kasir@basoaci.com')->firstOrFail();

        $this->actingAs($cashier, 'api')
            ->postJson('/api/ai/chat', ['pertanyaan' => 'Berapa harga Paket 22K?'])
            ->assertStatus(200)
            ->assertJsonPath('jawaban', 'Harga Paket 22K Rp22.000.');

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/ai/chat')
                && ! isset($request['data'])
                && ! isset($request['riwayat']);
        });
    }

    public function test_admin_chat_sends_sales_data(): void
    {
        $admin = User::where('email', 'admin@basoaci.com')->firstOrFail();

        $this->actingAs($admin, 'api')
            ->postJson('/api/ai/chat', ['pertanyaan' => 'Bagaimana omzet minggu ini?'])
            ->assertStatus(200);

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/ai/chat')
                && isset($request['data']['total_omzet'])
                && count($request['riwayat']) === 14;
        });
    }

    public function test_admin_summary_includes_forecast(): void
    {
        $admin = User::where('email', 'admin@basoaci.com')->firstOrFail();

        $this->actingAs($admin, 'api')
            ->postJson('/api/ai/summary')
            ->assertStatus(200)
            ->assertJsonPath('sumber', 'llm');

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/ai/forecast')
                && count($request['riwayat']) === 14
                && ! empty($request['mulai']);
        });

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/ai/summary')
                && isset($request['data']['prediksi_7_hari']);
        });
    }
}
