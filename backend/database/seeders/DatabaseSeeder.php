<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use App\Models\StoreSetting;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // 1. Seed Users
        User::updateOrCreate(
            ['email' => 'admin@basoaci.com'],
            [
                'name' => 'Admin Owner',
                'password' => Hash::make('admin123'),
                'role' => 'admin',
                'is_active' => true,
            ]
        );

        User::updateOrCreate(
            ['email' => 'kasir@basoaci.com'],
            [
                'name' => 'Kasir Rina',
                'password' => Hash::make('kasir123'),
                'role' => 'cashier',
                'is_active' => true,
            ]
        );

        // 2. Store Setting
        StoreSetting::updateOrCreate(
            ['id' => 1],
            [
                'store_name' => 'Baso Aci Juara & Es Segar',
                'address' => 'Jl. Pajajaran No. 45, Bandung',
                'phone' => '0812-3456-7890',
                'receipt_footer' => 'Terima kasih atas kunjungan Anda! Selamat menikmati hidangan baso aci & es segar.',
            ]
        );

        // 3. Categories
        $catBasoAci = Category::updateOrCreate(['slug' => 'baso-aci'], ['name' => 'Baso Aci', 'icon' => 'Soup']);
        $catMinuman = Category::updateOrCreate(['slug' => 'minuman-es'], ['name' => 'Minuman Es', 'icon' => 'GlassWater']);
        $catTopping = Category::updateOrCreate(['slug' => 'topping-ekstra'], ['name' => 'Topping & Ekstra', 'icon' => 'PlusCircle']);
        $catCamilan = Category::updateOrCreate(['slug' => 'camilan'], ['name' => 'Camilan', 'icon' => 'Cookie']);

        // 4. Products
        $products = [
            // Baso Aci
            [
                'category_id' => $catBasoAci->id,
                'name' => 'Baso Aci Komplit Juara',
                'code' => 'BAC-01',
                'description' => 'Isi aci polos & keju, batagor kering, siomay mini, pilus cikur, cuanki lidah, jeruk limau, bumbu rempah khas.',
                'price' => 18000,
                'cost_price' => 11000,
                'is_available' => true,
            ],
            [
                'category_id' => $catBasoAci->id,
                'name' => 'Baso Aci Tulang Rangu Spesial',
                'code' => 'BAC-02',
                'description' => 'Baso tulang rangu krenyes gurih, cuanki lidah, siomay mini, bumbu bawang gurih pedas.',
                'price' => 22000,
                'cost_price' => 14000,
                'is_available' => true,
            ],
            [
                'category_id' => $catBasoAci->id,
                'name' => 'Baso Aci Mercon Pedas Mampus',
                'code' => 'BAC-03',
                'description' => 'Kuah pedas membara cabai domba asli, level cabai meletup, tahu cuanki empuk.',
                'price' => 20000,
                'cost_price' => 12500,
                'is_available' => true,
            ],
            [
                'category_id' => $catBasoAci->id,
                'name' => 'Baso Aci Cuanki Urat',
                'code' => 'BAC-04',
                'description' => 'Perpaduan baso aci kenyal dan baso urat sapi asli dengan cuanki tahu renyah.',
                'price' => 21000,
                'cost_price' => 13000,
                'is_available' => true,
            ],

            // Minuman Es
            [
                'category_id' => $catMinuman->id,
                'name' => 'Es Teh Manis Jumbo',
                'code' => 'MNM-01',
                'description' => 'Teh wangi melati segar disajikan dingin manis ukuran jumbo 22oz.',
                'price' => 5000,
                'cost_price' => 2000,
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Es Jeruk Peras Murni',
                'code' => 'MNM-02',
                'description' => 'Jeruk medan peras asli kaya vitamin C, segar pelepas dahaga pedas.',
                'price' => 8000,
                'cost_price' => 4000,
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Es Campur Segar Juara',
                'code' => 'MNM-03',
                'description' => 'Kelapa muda serut, cincau hitam kenyal, kolang-kaling manis, sirup merah & susu kental.',
                'price' => 15000,
                'cost_price' => 9000,
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Es Lumut Coklat Milo',
                'code' => 'MNM-04',
                'description' => 'Jelly lumut coklat lumer disiram susu evaporasi creamy dan Milo bubuk.',
                'price' => 10000,
                'cost_price' => 5500,
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Es Kopi Susu Gula Aren',
                'code' => 'MNM-05',
                'description' => 'Kopi robusta kental berpadu santapan gula aren murni dan susu fresh.',
                'price' => 12000,
                'cost_price' => 6000,
                'is_available' => true,
            ],

            // Topping & Ekstra
            [
                'category_id' => $catTopping->id,
                'name' => 'Pilus Cikur Renyah',
                'code' => 'TOP-01',
                'description' => 'Pilus kencur renyah gurih 1 mangkuk mini.',
                'price' => 3000,
                'cost_price' => 1500,
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'Cuanki Lidah Krispi (3 pcs)',
                'code' => 'TOP-02',
                'description' => 'Cuanki lidah gurih renyah enak disiram kuah panas baso aci.',
                'price' => 5000,
                'cost_price' => 2500,
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'Batagor Mini Kering',
                'code' => 'TOP-03',
                'description' => 'Batagor tahu kering garing 5 pcs.',
                'price' => 4000,
                'cost_price' => 2000,
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'Telur Rebus / Ceplok',
                'code' => 'TOP-04',
                'description' => 'Telur ayam segar rebus matang atau ceplok hangat.',
                'price' => 4000,
                'cost_price' => 2500,
                'is_available' => true,
            ],

            // Camilan
            [
                'category_id' => $catCamilan->id,
                'name' => 'Cireng Krispi Bumbu Rujak',
                'code' => 'CML-01',
                'description' => 'Cireng kenyal di dalam krispi di luar dengan cocolan bumbu rujak pedas manis.',
                'price' => 12000,
                'cost_price' => 6000,
                'is_available' => true,
            ],
            [
                'category_id' => $catCamilan->id,
                'name' => 'Pangsit Goreng Balado Pedas',
                'code' => 'CML-02',
                'description' => 'Keripik kulit pangsit renyah dengan taburan bumbu balado pedas gurih.',
                'price' => 10000,
                'cost_price' => 5000,
                'is_available' => true,
            ],
        ];

        foreach ($products as $prod) {
            Product::updateOrCreate(['code' => $prod['code']], $prod);
        }

        // 5. Seed Transactions from CSV
        $this->call(TransactionCsvSeeder::class);

        // 6. Seed Transaction Details from CSV
        $this->call(TransactionDetailCsvSeeder::class);
    }
}
