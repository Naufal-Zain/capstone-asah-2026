<?php
require __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$total = App\Models\Product::count();
$withImage = App\Models\Product::whereNotNull('image')->count();
$noImage = $total - $withImage;

echo "📊 Status Foto Menu Bacitul Terasku\n";
echo "=====================================\n";
echo "Total produk: $total\n";
echo "✅ Punya foto: $withImage\n";
echo "❌ Tanpa foto: $noImage\n";
echo "\nPersentase: " . round(($withImage / $total) * 100, 1) . "%\n";
