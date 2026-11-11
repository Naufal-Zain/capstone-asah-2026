<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PosApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_user_can_login_and_get_token(): void
    {
        $response = $this->postJson('/api/login', [
            'email' => 'admin@basoaci.com',
            'password' => 'admin123',
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'role']]);
    }

    public function test_cashier_can_checkout_and_generate_invoice(): void
    {
        $cashier = User::where('email', 'kasir@basoaci.com')->first();
        $product = Product::where('is_available', true)->first();

        $response = $this->actingAs($cashier, 'sanctum')->postJson('/api/transactions', [
            'items' => [
                [
                    'product_id' => $product->id,
                    'quantity' => 2,
                    'notes' => 'Ekstra pedas',
                ],
            ],
            'payment_method' => 'cash',
            'cash_amount' => $product->price * 2 + 10000,
            'notes' => 'Dine in meja 4',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.payment_status', 'paid');

        $this->assertEquals($product->price * 2, $response->json('data.total_amount'));
        $this->assertEquals(10000, $response->json('data.change_amount'));

        $this->assertDatabaseHas('transactions', [
            'total_amount' => $product->price * 2,
            'payment_method' => 'cash',
            'payment_status' => 'paid',
        ]);
    }

    public function test_unavailable_product_cannot_be_ordered(): void
    {
        $cashier = User::where('email', 'kasir@basoaci.com')->first();
        $product = Product::first();
        $product->update(['is_available' => false]);

        $response = $this->actingAs($cashier, 'sanctum')->postJson('/api/transactions', [
            'items' => [
                [
                    'product_id' => $product->id,
                    'quantity' => 1,
                ],
            ],
            'payment_method' => 'cash',
            'cash_amount' => $product->price,
        ]);

        $response->assertStatus(422);
    }

    public function test_dashboard_stats_and_cancellation(): void
    {
        $cashier = User::where('email', 'kasir@basoaci.com')->first();
        $product = Product::where('is_available', true)->first();

        // 1. Checkout
        $checkout = $this->actingAs($cashier, 'sanctum')->postJson('/api/transactions', [
            'items' => [
                ['product_id' => $product->id, 'quantity' => 1],
            ],
            'payment_method' => 'cash',
            'cash_amount' => $product->price,
        ]);
        $txId = $checkout->json('data.id');

        // 2. Check stats -> omzet includes this transaction
        $stats = $this->actingAs($cashier, 'sanctum')->getJson('/api/dashboard/stats');
        $stats->assertStatus(200);
        $this->assertEquals($product->price, $stats->json('today_omzet'));

        // 3. Cancel transaction
        $cancel = $this->actingAs($cashier, 'sanctum')->postJson("/api/transactions/{$txId}/cancel", [
            'reason' => 'Pelanggan salah pesan dan minta batal',
        ]);
        $cancel->assertStatus(200);

        // 4. Check stats again -> omzet now 0
        $statsAfter = $this->actingAs($cashier, 'sanctum')->getJson('/api/dashboard/stats');
        $this->assertEquals(0, $statsAfter->json('today_omzet'));
    }

    public function test_excel_export_returns_download_stream(): void
    {
        $admin = User::where('email', 'admin@basoaci.com')->first();

        $response = $this->actingAs($admin, 'sanctum')->get('/api/reports/export-excel?period=today');

        $response->assertStatus(200);
        $response->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }
}
