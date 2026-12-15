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
            '*/ai/chat' => function ($request) {
                // Simulasi AI Service versi lama yang tetap menjawab prediksi.
                // Backend harus menyaring jawaban itu untuk akun kasir.
                $pertanyaan = strtolower((string) ($request['pertanyaan'] ?? ''));

                if (str_contains($pertanyaan, 'prediksi')) {
                    return Http::response([
                        'jawaban' => 'Total Prediksi 7 Hari: Rp10.329.989.',
                        'intent' => 'tanya_penjualan',
                        'confidence' => 0.97,
                        'sumber' => 'llm',
                        'catatan' => null,
                        'forecast' => [
                            [
                                'tanggal' => '2026-12-06',
                                'hari' => 'Minggu',
                                'prediksi_omzet' => 2000206,
                                'estimasi_transaksi' => 33,
                                'estimasi_porsi' => 96,
                            ],
                        ],
                    ]);
                }

                return Http::response([
                    'jawaban' => 'Setelah transaksi tersimpan, tekan tombol Cetak struk.',
                    'intent' => 'tanya_produk',
                    'confidence' => 0.9,
                    'sumber' => 'llm',
                    'catatan' => null,
                    'forecast' => null,
                ]);
            },
            '*/ai/keluhan*' => function ($request) {
                if (str_contains($request->url(), 'KEL-19700101-ZZZZ')) {
                    return Http::response(['detail' => 'Tiket tidak ditemukan'], 404);
                }

                return Http::response([
                    'jumlah' => 1,
                    'keluhan' => [
                        [
                            'tiket' => 'KEL-20261213-AB12',
                            'waktu' => '2026-12-13T10:00:00',
                            'teks' => 'Aplikasi error saat menyimpan transaksi',
                            'status' => 'baru',
                            'kanal' => 'chat',
                            'confidence' => 0.82,
                        ],
                    ],
                ]);
            },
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

        $this->actingAs($cashier, 'api')
            ->getJson('/api/ai/keluhan')
            ->assertStatus(403);

        $this->actingAs($cashier, 'api')
            ->patchJson('/api/ai/keluhan/KEL-20261213-AB12', ['status' => 'selesai'])
            ->assertStatus(403);
    }

    public function test_admin_reads_complaint_tickets(): void
    {
        $admin = User::where('email', 'admin@basoaci.com')->firstOrFail();

        $this->actingAs($admin, 'api')
            ->getJson('/api/ai/keluhan?status=baru&limit=10')
            ->assertStatus(200)
            ->assertJsonPath('jumlah', 1)
            ->assertJsonPath('keluhan.0.tiket', 'KEL-20261213-AB12')
            ->assertJsonPath('keluhan.0.status', 'baru');

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/ai/keluhan')
                && str_contains($request->url(), 'status=baru')
                && str_contains($request->url(), 'limit=10');
        });
    }

    public function test_admin_marks_complaint_as_done(): void
    {
        $admin = User::where('email', 'admin@basoaci.com')->firstOrFail();

        $this->actingAs($admin, 'api')
            ->patchJson('/api/ai/keluhan/KEL-20261213-AB12', ['status' => 'selesai'])
            ->assertStatus(200)
            ->assertJsonPath('keluhan.0.tiket', 'KEL-20261213-AB12');

        Http::assertSent(function ($request) {
            return $request->method() === 'PATCH'
                && str_contains($request->url(), '/ai/keluhan/KEL-20261213-AB12')
                && $request['status'] === 'selesai';
        });
    }

    public function test_admin_gets_404_when_complaint_ticket_is_missing(): void
    {
        $admin = User::where('email', 'admin@basoaci.com')->firstOrFail();

        $this->actingAs($admin, 'api')
            ->patchJson('/api/ai/keluhan/KEL-19700101-ZZZZ', ['status' => 'selesai'])
            ->assertStatus(404)
            ->assertJsonPath('message', 'Tiket KEL-19700101-ZZZZ tidak ditemukan.');
    }

    public function test_cashier_chat_does_not_send_sales_data(): void
    {
        $cashier = User::where('email', 'kasir@basoaci.com')->firstOrFail();

        $this->actingAs($cashier, 'api')
            ->postJson('/api/ai/chat', ['pertanyaan' => 'Bagaimana cara mencetak struk?'])
            ->assertStatus(200)
            ->assertJsonPath('jawaban', 'Setelah transaksi tersimpan, tekan tombol Cetak struk.');

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/ai/chat')
                && ! isset($request['data'])
                && ! isset($request['riwayat']);
        });
    }

    public function test_cashier_chat_never_receives_forecast_or_sales_answer(): void
    {
        $cashier = User::where('email', 'kasir@basoaci.com')->firstOrFail();

        $response = $this->actingAs($cashier, 'api')
            ->postJson('/api/ai/chat', ['pertanyaan' => 'prediksi omzet 7 hari']);

        $response->assertOk()
            ->assertJsonPath('sumber', 'ditolak')
            ->assertJsonPath('forecast', null);

        $this->assertStringContainsString('pemilik usaha', $response->json('jawaban'));
        $this->assertStringNotContainsString('Total Prediksi', $response->json('jawaban'));

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/ai/chat')
                && $request['peran'] === 'kasir'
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
                && $request['peran'] === 'admin'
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

    public function test_admin_can_reload_dashboard_ai_cards_without_throttling(): void
    {
        $admin = User::where('email', 'admin@basoaci.com')->firstOrFail();

        // Dashboard memuat insight + daftar keluhan hampir bersamaan, lalu
        // admin membuka tab Keluhan. Kuota LLM dan kuota tiket harus terpisah:
        // 20x summary (20 request) dan 20x2 daftar keluhan (40 request) tetap
        // di bawah batas masing-masing, walau totalnya 60 request per menit.
        for ($i = 0; $i < 20; $i++) {
            $this->actingAs($admin, 'api')
                ->postJson('/api/ai/summary')
                ->assertOk();

            $this->actingAs($admin, 'api')
                ->getJson('/api/ai/keluhan')
                ->assertOk();

            $this->actingAs($admin, 'api')
                ->getJson('/api/ai/keluhan?status=selesai')
                ->assertOk();
        }
    }
}
