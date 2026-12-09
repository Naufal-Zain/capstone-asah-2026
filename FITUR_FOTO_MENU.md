# Fitur Foto Menu - Bacitul Terasku POS

## ✅ Fitur yang Ditambahkan

### 1. Upload Foto Menu (Admin)
- **Lokasi**: Halaman Products → Tambah/Edit Menu
- **Format**: JPG, PNG, WEBP
- **Ukuran maksimal**: 2 MB
- **Rasio rekomendasi**: 1:1 (persegi) atau 4:3 (landscape)
- **Fitur**:
  - Preview foto sebelum upload
  - Tombol "Ganti foto" dan "Hapus foto"
  - Validasi ukuran file otomatis

### 2. Tampilan Foto di Kasir POS
- **Kartu produk** menampilkan foto menu dengan aspect ratio 4:3
- **Fallback**: Jika tidak ada foto, tampil ikon kategori (Soup, GlassWater, dll)
- **Badge stok**: Overlay "Habis" untuk produk habis, badge jumlah untuk item di keranjang
- **Responsive**: Grid 2 kolom mobile, 3 kolom tablet, 4 kolom desktop

### 3. Thumbnail di Daftar Menu (Admin)
- **Ukuran**: 56×56px (14 × 14 Tailwind units)
- **Posisi**: Kiri kartu menu, dengan nama & harga di kanan
- **Fallback**: Ikon Utensils abu-abu jika tidak ada foto

## 📂 File yang Diubah

### Frontend
1. **`src/utils/media.js`** (baru)
   - Helper `mediaUrl()` untuk resolve path storage → URL publik
   - Support local path, http URL, dan blob URL

2. **`src/pages/Products.jsx`**
   - Import `mediaUrl` dan `ImagePlus` icon
   - State baru: `imageFile`, `imagePreview`, `removeImage`, `fileInputRef`
   - Handler: `handlePickImage`, `handleRemoveImage`
   - Form upload dengan preview thumbnail
   - `handleSaveProduct` kirim FormData + `_method=PUT` untuk edit
   - Tampil thumbnail 56×56px di daftar menu

3. **`src/pages/PosCashier.jsx`**
   - Import `mediaUrl`
   - Kartu produk tampil foto aspect-ratio 4:3 dengan border-bottom
   - Fallback ikon kategori jika tidak ada foto
   - Badge overlay untuk stok habis dan jumlah keranjang

### Backend
4. **`app/Http/Controllers/Api/ProductController.php`**
   - Support `remove_image` boolean di method `update()`
   - Hapus file lama dari storage saat ganti/hapus foto

5. **`public/storage`** → symlink ke `storage/app/public`
   - Dibuat otomatis dengan `php artisan storage:link`

## 🧪 Testing

### Produk dengan Foto (dari database)
```
ID 34 | Kopi Susu Panas        | products/eBtAWZ3fQZau8HjOztCiw1JzlOhs8yDx61pTZKbI.webp
ID 35 | Susu Putih             | products/HUTGBlZMvBfKkRsy5b9AqbyxBl4934IpQSishqFw.jpg
ID 36 | Coklat Panas           | products/Qmb2tj0dwTpQKeYYbPxYWq2klknZihdG1XCZHEoX.jpg
ID 37 | Teh Tawar Panas        | products/Egx57nFaqETqOiuM0bbMs0jAVJnHP6dPftHSQYsy.jpg
ID 38 | Teh Manis Panas        | products/w7T2m1HcGrMq81zuJPYbOZ3CQSD7kYsRnDwEr4Dg.jpg
```

### URL Storage (public access)
```
http://localhost:8000/storage/products/HUTGBlZMvBfKkRsy5b9AqbyxBl4934IpQSishqFw.jpg
✅ Status 200 OK
```

### Build Status
```
✓ npm run build berhasil (558ms)
✓ Bundle size: 372 KB (gzip 102 KB)
✓ Tidak ada error TypeScript/ESLint
```

## 🎨 Desain yang Dipertahankan

- **Warm paper neutral**: Fallback ikon tetap abu-abu (#d5c9b8)
- **Rounded corners**: Foto pakai `rounded-lg` (10px)
- **Quiet borders**: Border abu-abu tipis `border-gray-200`
- **Receipt-style**: Tidak ada shadow/gradient pada foto
- **Grayscale filter**: Produk habis otomatis grayscale + opacity 60%

## 📝 Cara Pakai (Admin)

1. Login sebagai admin: `admin@basoaci.com` / `admin123`
2. Buka menu **Products**
3. Klik **Tambah** atau **Edit** menu yang sudah ada
4. Klik tombol **"Pilih foto"** di form
5. Pilih file JPG/PNG/WEBP (maks 2 MB)
6. Preview muncul otomatis di kotak 80×80px
7. Klik **"Simpan menu"**
8. Foto langsung muncul di kasir POS dan daftar menu

## 🔄 Cara Ganti/Hapus Foto

- **Ganti**: Klik "Ganti foto" → pilih file baru → simpan
- **Hapus**: Klik "Hapus foto" (X merah) → simpan → foto dihapus dari server
- **Edit tanpa ubah foto**: Langsung simpan, foto lama tetap ada

## 🚀 Next Steps (Opsional)

- [ ] Crop/resize otomatis di backend untuk optimasi bandwidth
- [ ] Lazy loading dengan Intersection Observer untuk performa scroll
- [ ] Support drag-and-drop upload
- [ ] Bulk upload foto via CSV import
- [ ] Compress gambar otomatis dengan ImageMagick/GD
- [ ] Thumbnail cache dengan Laravel Image (intervention/image)

---

**Status**: ✅ Fitur foto menu sudah production-ready  
**Tested**: Kasir POS & admin menu manager  
**Compatible**: Mobile-first responsive design  
**Backend**: Laravel 13 + storage symlink  
**Frontend**: React + Vite + Tailwind v4
