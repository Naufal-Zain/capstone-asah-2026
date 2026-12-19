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
     *
     * Katalog di bawah ini disalin dari database `pos_baso_aci` (Laragon)
     * per 16 Desember 2026: 3 kategori, 36 produk, dan identitas toko
     * "Bacitul Terasku". Harga, kode, deskripsi, dan ketersediaan mengikuti
     * baris aslinya, termasuk `cost_price` yang masih kosong untuk hampir
     * semua menu.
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
                'store_name' => 'Bacitul Terasku',
                'address' => 'Jl. Pajajaran No. 45, Bandung',
                'phone' => '0812-3456-7890',
                'receipt_footer' => 'Terima kasih atas kunjungan Anda! Selamat menikmati hidangan baso aci & es segar.',
            ]
        );

        // 3. Categories
        $catBasoAci = Category::updateOrCreate(['slug' => 'baso-aci'], ['name' => 'Baso Aci', 'icon' => 'Soup']);
        $catMinuman = Category::updateOrCreate(['slug' => 'minuman'], ['name' => 'Minuman', 'icon' => 'GlassWater']);
        $catTopping = Category::updateOrCreate(['slug' => 'topping-ekstra'], ['name' => 'Topping & Ekstra', 'icon' => 'PlusCircle']);

        // 4. Products
        //
        // Kolom `image` ikut disalin apa adanya. Berkas fotonya adalah hasil
        // unggahan pemilik toko di storage/app/public/products, bukan bagian
        // dari repo; bila belum ada, kartu menu memakai ikon kategori.
        $products = [
            // Baso Aci
            [
                'category_id' => $catBasoAci->id,
                'name' => 'Paket 15K',
                'code' => 'BAC-01',
                'description' => "Baso Urat Besar (1)\r\nBaso Aci (3)\r\nAll Toping",
                'price' => 15000,
                'cost_price' => null,
                'image' => 'products/uzD1BCu1hFptatfzWNto9JnimS9uU2xj75qasgRL.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catBasoAci->id,
                'name' => 'Paket 18K',
                'code' => 'BAC-02',
                'description' => "Baso Urat Besar (1)\r\nBaso Aci (3)\r\nTulang (1)\r\nAll Toping",
                'price' => 18000,
                'cost_price' => null,
                'image' => 'products/KRvKyukho3NbQEDsbGhVV9AkHRtl3CagZAx4KNPf.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catBasoAci->id,
                'name' => 'Paket 20k',
                'code' => 'BAC-03',
                'description' => "Baso Urat Besar (1)\r\nBaso Aci (3)\r\nTulang (1)\r\nCeker (1)\r\nAll Toping",
                'price' => 20000,
                'cost_price' => null,
                'image' => 'products/cJTIIKPOxdqzF9t6pQJjcNijP9h41GVjDSszSuy6.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catBasoAci->id,
                'name' => 'Paket 22K',
                'code' => 'BAC-04',
                'description' => "Baso Urat Besar (1)\r\nBaso Kecil (2)\r\nBaso Aci (3)\r\nTulang (1)\r\nCeker (1)\r\nAll Toping",
                'price' => 22000,
                'cost_price' => 13000,
                'image' => 'products/V9jFWSgvqublSby0G44uEiyoXctHoqaiccImJs74.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catBasoAci->id,
                'name' => 'Paket 25K',
                'code' => 'BAC-05',
                'description' => "Tetelan\r\nBaso Urat Besar (1)\r\nBaso Kecil (2)\r\nBaso Aci (3)\r\nTulang (1)\r\nCeker (1)\r\nAll Toping",
                'price' => 25000,
                'cost_price' => null,
                'image' => 'products/Pb3gnpWSCh1lMu1fJtOKbLTEX0Ou51FIeiqgZVOq.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catBasoAci->id,
                'name' => 'Paket 27K',
                // Kode di database memang ditulis "Bac-06"; disalin apa adanya
                // agar updateOrCreate menemukan baris yang sama.
                'code' => 'Bac-06',
                'description' => "Indomie\r\nBaso Urat Besar (1)\r\nBaso Kecil (2)\r\nBaso Aci (3)\r\nTulang (1)\r\nCeker (1)\r\nAll Toping",
                'price' => 27000,
                'cost_price' => null,
                'image' => 'products/9cHzO4bLrZOP3fH55YhPuBlIASZlhmEUwAtcPaEE.jpg',
                'is_available' => true,
            ],

            // Minuman
            [
                'category_id' => $catMinuman->id,
                'name' => 'Nutrisari',
                'code' => 'MNM-01',
                'description' => null,
                'price' => 6000,
                'cost_price' => null,
                'image' => 'products/IGFZ3ns0Ankzeduk6NVwKJwDdBej7FOaxQWBRt9Z.png',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Teh Pucuk',
                'code' => 'MNM-02',
                'description' => null,
                'price' => 5000,
                'cost_price' => null,
                'image' => 'products/Ps6ZDRcpiszmmynGI3UJVEy2Y2kdq6XmPTefonvA.webp',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Floridina',
                'code' => 'MNM-03',
                'description' => null,
                'price' => 5000,
                'cost_price' => null,
                'image' => 'products/2z9yqqlF3ZNXdwvrjEdZaWPti4mhBQde8sX1FuFA.webp',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Aqua Botol',
                'code' => 'MNM-04',
                'description' => null,
                'price' => 5000,
                'cost_price' => null,
                'image' => 'products/aA5hSmzmxhIsr5SIENLIeGTwCJtG7u1XS4o1VFb2.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Vit Gelas',
                'code' => 'MNM-05',
                'description' => null,
                'price' => 1000,
                'cost_price' => null,
                'image' => 'products/OG6dFgtTnZ8OLp2OD94r4fdmuCYYs70UEvcsg70c.avif',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Tea Jus (Semua Rasa)',
                'code' => 'MNM-06',
                'description' => null,
                'price' => 3000,
                'cost_price' => null,
                'image' => 'products/TQqtoia1LCxxazMKMbq5A2CjbiwLSD73UuM9KSLd.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Es Good Day',
                'code' => 'MNM-07',
                'description' => null,
                'price' => 7000,
                'cost_price' => null,
                'image' => 'products/inYYjh5KI7WJ1mhTZN8af0IGJn0JDrgw194vO4mG.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Es Teh Tarik',
                'code' => 'MNM-08',
                'description' => null,
                'price' => 7000,
                'cost_price' => null,
                'image' => 'products/779jPW0wljIZP2qeW3EZ3ZxsuZEuHZUNTKRExwcL.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Es Teh Tawar',
                'code' => 'MNM-09',
                'description' => null,
                'price' => 2000,
                'cost_price' => null,
                'image' => 'products/RvTEz5odNbG1im2XUxJmnPBqqjkqLG8Tj4oHeaOB.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Es Teh Manis',
                'code' => 'MNM-10',
                'description' => null,
                'price' => 5000,
                'cost_price' => null,
                'image' => 'products/XCBisz8Buq5F0L0YeCJ04eNqgkomD0a6Ozv2VGmL.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Kopi Hitam Panas (Tanpa Gula)',
                'code' => 'MNM-11',
                'description' => null,
                'price' => 3000,
                'cost_price' => null,
                'image' => 'products/Cc4q7awID2uNnJF0dNAmb3yQ91uVgrilDDIxTWai.webp',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Kopi Hitam Panas',
                'code' => 'MNM-12',
                'description' => null,
                'price' => 5000,
                'cost_price' => null,
                'image' => 'products/CRzdt61KCQPiBvNWNLxdRXptyK4mKj5TbQ5TvBHI.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Kopi Susu Panas',
                'code' => 'MNM-13',
                'description' => null,
                'price' => 5000,
                'cost_price' => null,
                'image' => 'products/eBtAWZ3fQZau8HjOztCiw1JzlOhs8yDx61pTZKbI.webp',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Susu Putih',
                'code' => 'MNM-14',
                'description' => null,
                'price' => 5000,
                'cost_price' => null,
                'image' => 'products/HUTGBlZMvBfKkRsy5b9AqbyxBl4934IpQSishqFw.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Coklat Panas',
                'code' => 'MNM-15',
                'description' => null,
                'price' => 5000,
                'cost_price' => null,
                'image' => 'products/Qmb2tj0dwTpQKeYYbPxYWq2klknZihdG1XCZHEoX.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Teh Tawar Panas',
                'code' => 'MNM-16',
                'description' => null,
                'price' => 2000,
                'cost_price' => null,
                'image' => 'products/Egx57nFaqETqOiuM0bbMs0jAVJnHP6dPftHSQYsy.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catMinuman->id,
                'name' => 'Teh Manis Panas',
                'code' => 'MNM-17',
                'description' => null,
                'price' => 4000,
                'cost_price' => null,
                'image' => 'products/w7T2m1HcGrMq81zuJPYbOZ3CQSD7kYsRnDwEr4Dg.jpg',
                'is_available' => true,
            ],

            // Topping & Ekstra
            [
                'category_id' => $catTopping->id,
                'name' => 'Ceker',
                'code' => 'TOP-01',
                'description' => null,
                'price' => 3000,
                'cost_price' => null,
                'image' => 'products/CQ4wMFwhCeKFgW9pzs1Z2tHbI4ltxvlmM9ET6sZU.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'Tulang',
                'code' => 'TOP-02',
                'description' => null,
                'price' => 3000,
                'cost_price' => null,
                'image' => 'products/Mn1zHsWbEMmhRQsobkXUp41CylsADLKlPsUyPZQP.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'Indomie',
                'code' => 'TOP-03',
                'description' => null,
                'price' => 6000,
                'cost_price' => null,
                'image' => 'products/9SmhmxWXoWEcwg1ZIycfqV9kLm2sSYxfDjrL2pWt.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'Bakso Besar',
                'code' => 'TOP-04',
                'description' => null,
                'price' => 4000,
                'cost_price' => null,
                'image' => 'products/v5l0afGXDuHHEytST2ngq92RkFYokdHkq83OsD0k.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'Bakso Kecil (Isi 3)',
                'code' => 'TOP-05',
                'description' => null,
                'price' => 5000,
                'cost_price' => null,
                'image' => 'products/QqAxvBCrd7Y9hiREZfBOOXNdenbKHU5yX2tSu8ON.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'Lidah (Isi 3)',
                'code' => 'TOP-06',
                'description' => null,
                'price' => 5000,
                'cost_price' => null,
                'image' => 'products/GUIjS1x6fvsAsLPjiWWVeh1NrQ0NcGO7kvf8YcDq.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'Turing (Isi 3)',
                'code' => 'TOP-07',
                'description' => null,
                'price' => 5000,
                'cost_price' => null,
                'image' => 'products/XIpapP4D5EuYrHXEM6fyrOB75Tmlw56fTThm2CfQ.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'All Toping',
                'code' => 'TOP-08',
                'description' => null,
                'price' => 6000,
                'cost_price' => null,
                'image' => 'products/DJXsvN7U9Cx9oNSJJxFe0ANNeZaIXOx1YMJnIU9K.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'Tahu Bakso',
                'code' => 'TOP-09',
                'description' => null,
                'price' => 3000,
                'cost_price' => null,
                'image' => 'products/ZXmunTXorLS0URXkyhX0d8VPux8iljVwV5l2qebY.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'Sayap',
                'code' => 'TOP-10',
                'description' => null,
                'price' => 3000,
                'cost_price' => null,
                'image' => 'products/eabFWEqGEoQk8T0WHlO17IZUXXmzlrKsasIoxrx6.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'Jamur Enoki',
                'code' => 'TOP-11',
                'description' => null,
                'price' => 5000,
                'cost_price' => null,
                'image' => 'products/HEZLbRSrAMhVvzyU43zpTpgVC20VpCGT5FCw5z3G.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'Tetelan',
                'code' => 'TOP-12',
                'description' => null,
                'price' => 5000,
                'cost_price' => null,
                'image' => 'products/TV17wb9nDXESVUh6VLvepngZX8uZjYliLqzzF7K9.jpg',
                'is_available' => true,
            ],
            [
                'category_id' => $catTopping->id,
                'name' => 'Kikil',
                'code' => 'TOP-13',
                'description' => null,
                'price' => 3000,
                'cost_price' => null,
                'image' => 'products/yrMKqlKIP5wEs4DGMfL8RAn0QAGH2IUZaYhraLrQ.jpg',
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
