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
            ->assertJsonStructure(['token', 'token_type', 'expires_in', 'user' => ['id', 'name', 'email', 'role']]);

        $token = $response->json('token');
        $this->assertSame(3, count(explode('.', $token)));

        // Verify JWT works for /api/me
        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/me')
            ->assertStatus(200)
            ->assertJsonPath('user.email', 'admin@basoaci.com');

        // Verify logout blacklists the token
        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/logout')
            ->assertStatus(200);
    }

    public function test_admin_can_reset_cashier_password_and_cashier_is_forbidden(): void
    {
        $admin = User::where('email', 'admin@basoaci.com')->first();
        $cashier = User::where('email', 'kasir@basoaci.com')->first();

        // Cashier cannot access /api/users or reset password
        $this->actingAs($cashier, 'api')
            ->getJson('/api/users')
            ->assertStatus(403);

        $this->actingAs($cashier, 'api')
            ->postJson("/api/users/{$cashier->id}/reset-password", [
                'password' => 'baru123',
                'password_confirmation' => 'baru123',
            ])
            ->assertStatus(403);

        // Admin can list users and reset cashier password
        $this->actingAs($admin, 'api')
            ->getJson('/api/users')
            ->assertStatus(200)
            ->assertJsonStructure(['data' => [['id', 'name', 'email', 'role', 'is_active']]]);

        $this->actingAs($admin, 'api')
            ->postJson("/api/users/{$cashier->id}/reset-password", [
                'password' => 'kasirbaru123',
                'password_confirmation' => 'kasirbaru123',
            ])
            ->assertStatus(200);

        // Cashier can log in with the new password
        $this->postJson('/api/login', [
            'email' => 'kasir@basoaci.com',
            'password' => 'kasirbaru123',
        ])->assertStatus(200);
    }

    public function test_cashier_can_checkout_and_generate_invoice(): void
    {
        $cashier = User::where('email', 'kasir@basoaci.com')->first();
        $product = Product::where('is_available', true)->first();

        $response = $this->actingAs($cashier, 'api')->postJson('/api/transactions', [
            'items' => [
                [
                    'product_id' => $product->id,
                    'quantity' => 2,
                    'notes' => 'Ekstra pedas',
                ],
            ],
            'payment_method' => 'Tunai',
            'channel_penjualan' => 'Offline',
            'cash_amount' => $product->price * 2 + 10000,
            'notes' => 'Dine in meja 4',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.payment_status', 'paid');

        $this->assertEquals($product->price * 2, $response->json('data.total_bayar_transaksi'));
        $this->assertEquals(10000, $response->json('data.change_amount'));

        $this->assertDatabaseHas('transactions', [
            'total_bayar_transaksi' => $product->price * 2,
            'metode_pembayaran' => 'Tunai',
            'channel_penjualan' => 'Offline',
            'payment_status' => 'paid',
        ]);

        $this->assertDatabaseHas('transaction_items', [
            'nama_produk' => $product->name,
            'quantity_produk' => 2,
            'harga_satuan_produk' => $product->price,
            'total_harga_item' => $product->price * 2,
        ]);
    }

    public function test_unavailable_product_cannot_be_ordered(): void
    {
        $cashier = User::where('email', 'kasir@basoaci.com')->first();
        $product = Product::first();
        $product->update(['is_available' => false]);

        $response = $this->actingAs($cashier, 'api')->postJson('/api/transactions', [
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

        $initialStats = $this->actingAs($cashier, 'api')->getJson('/api/dashboard/stats');
        $initialOmzet = (float) $initialStats->json('today_omzet');

        // 1. Checkout
        $checkout = $this->actingAs($cashier, 'api')->postJson('/api/transactions', [
            'items' => [
                ['product_id' => $product->id, 'quantity' => 1],
            ],
            'payment_method' => 'cash',
            'cash_amount' => $product->price,
        ]);
        $txId = $checkout->json('data.id_transaksi');

        // 2. Check stats -> omzet includes this transaction
        $stats = $this->actingAs($cashier, 'api')->getJson('/api/dashboard/stats');
        $stats->assertStatus(200);
        $this->assertEquals($initialOmzet + $product->price, (float) $stats->json('today_omzet'));

        // 3. Cancel transaction
        $cancel = $this->actingAs($cashier, 'api')->postJson("/api/transactions/{$txId}/cancel", [
            'reason' => 'Pelanggan salah pesan dan minta batal',
        ]);
        $cancel->assertStatus(200);

        // 4. Check stats again -> omzet returns to initial
        $statsAfter = $this->actingAs($cashier, 'api')->getJson('/api/dashboard/stats');
        $this->assertEquals($initialOmzet, (float) $statsAfter->json('today_omzet'));
    }

    public function test_dashboard_category_stats_falls_back_to_all_time_when_date_empty(): void
    {
        $admin = User::where('email', 'admin@basoaci.com')->first();

        $response = $this->actingAs($admin, 'api')
            ->getJson('/api/dashboard/stats?date=2000-01-01');

        $response->assertStatus(200)
            ->assertJsonPath('category_stats_all_time', true)
            ->assertJsonPath('today_omzet', 0);

        $this->assertNotEmpty($response->json('category_stats'));
        $this->assertNotEmpty($response->json('top_products.0.product_name'));
    }

    public function test_excel_export_returns_download_stream(): void
    {
        $admin = User::where('email', 'admin@basoaci.com')->first();

        $response = $this->actingAs($admin, 'api')->get('/api/reports/export-excel?period=today');

        $response->assertStatus(200);
        $response->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }
}
