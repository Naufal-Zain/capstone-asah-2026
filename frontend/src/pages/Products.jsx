import React, { useState, useEffect, useRef } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatRupiah } from '../utils/formatters';
import { mediaUrl } from '../utils/media';
import Modal from '../components/ui/Modal';
import { useToast } from '../components/ui/ToastProvider';
import { useConfirm } from '../components/ui/ConfirmProvider';
import {
  Plus,
  Edit2,
  Trash2,
  X,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  Search,
  Utensils,
  Layers,
  RefreshCw,
  ImagePlus,
} from 'lucide-react';

const MAX_IMAGE_MB = 2;

export default function Products() {
  const toast = useToast();
  const confirm = useConfirm();
  const { isAdmin } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Product Modal State
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState({
    name: '',
    category_id: '',
    code: '',
    price: '',
    cost_price: '',
    description: '',
    is_available: true,
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const fileInputRef = useRef(null);

  // Category Modal State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [editingCategory, setEditingCategory] = useState(null);

  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [prodsRes, catsRes] = await Promise.all([
        api.get('/products'),
        api.get('/categories'),
      ]);
      setProducts(prodsRes.data || []);
      setCategories(catsRes.data || []);
      if (catsRes.data?.length > 0 && !productForm.category_id) {
        setProductForm((prev) => ({ ...prev, category_id: catsRes.data[0].id }));
      }
    } catch (err) {
      console.error(err);
      setLoadError('Gagal memuat data menu. Periksa koneksi Anda lalu coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter
  const filteredProducts = products.filter((p) => {
    const matchCat =
      selectedCategory === 'all' || p.category_id === Number(selectedCategory);
    const matchSearch =
      !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.code && p.code.toLowerCase().includes(search.toLowerCase()));
    return matchCat && matchSearch;
  });

  // Toggle availability (Quick switch)
  const handleToggleAvailability = async (product) => {
    try {
      const res = await api.patch(`/products/${product.id}/toggle-availability`);
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? res.data : p))
      );
    } catch (err) {
      toast.error('Gagal mengubah status ketersediaan: ' + err.message);
    }
  };

  // Open Create/Edit Product Modal
  const handleOpenProductModal = (product = null) => {
    setModalError('');
    setImageFile(null);
    setRemoveImage(false);
    if (product) {
      setEditingProduct(product);
      setProductForm({
        name: product.name,
        category_id: product.category_id,
        code: product.code || '',
        price: product.price,
        cost_price: product.cost_price || '',
        description: product.description || '',
        is_available: product.is_available,
      });
      setImagePreview(mediaUrl(product.image));
    } else {
      setEditingProduct(null);
      setProductForm({
        name: '',
        category_id: categories[0]?.id || '',
        code: '',
        price: '',
        cost_price: '',
        description: '',
        is_available: true,
      });
      setImagePreview(null);
    }
    setIsProductModalOpen(true);
  };

  const handlePickImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      setModalError(`Ukuran foto maksimal ${MAX_IMAGE_MB} MB.`);
      e.target.value = '';
      return;
    }

    setModalError('');
    setImageFile(file);
    setRemoveImage(false);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setRemoveImage(true);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSaving(true);
    setModalError('');

    try {
      const formData = new FormData();
      formData.append('name', productForm.name);
      formData.append('category_id', String(Number(productForm.category_id)));
      formData.append('price', String(Number(productForm.price)));
      formData.append('cost_price', productForm.cost_price ? String(Number(productForm.cost_price)) : '');
      formData.append('description', productForm.description || '');
      formData.append('is_available', productForm.is_available ? '1' : '0');
      if (productForm.code.trim()) formData.append('code', productForm.code.trim());
      if (imageFile) formData.append('image', imageFile);
      if (removeImage) formData.append('remove_image', '1');

      let res;
      if (editingProduct) {
        // POST + _method keeps PHP able to parse the uploaded file.
        formData.append('_method', 'PUT');
        res = await api.post(`/products/${editingProduct.id}`, formData, true);
        setProducts((prev) =>
          prev.map((p) => (p.id === editingProduct.id ? res.data : p))
        );
      } else {
        res = await api.post('/products', formData, true);
        setProducts((prev) => [res.data, ...prev]);
      }

      setIsProductModalOpen(false);
      toast.success(editingProduct ? 'Perubahan menu disimpan.' : 'Menu baru berhasil ditambahkan.');
    } catch (err) {
      const firstError = err.errors ? Object.values(err.errors)[0]?.[0] : null;
      setModalError(firstError || err.message || 'Gagal menyimpan produk.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (id, name) => {
    const confirmed = await confirm({
      title: 'Hapus menu ini?',
      message: `Menu "${name}" akan dihapus permanen. Riwayat transaksi lama tetap tersimpan.`,
      confirmLabel: 'Ya, hapus',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await api.delete(`/products/${id}`);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      toast.success(`Menu "${name}" berhasil dihapus.`);
    } catch (err) {
      toast.error('Gagal menghapus produk: ' + err.message);
    }
  };

  // Category save
  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!categoryName.trim()) return;
    setSaving(true);
    try {
      if (editingCategory) {
        const res = await api.put(`/categories/${editingCategory.id}`, {
          name: categoryName,
        });
        setCategories((prev) =>
          prev.map((c) => (c.id === editingCategory.id ? res.data : c))
        );
      } else {
        const res = await api.post('/categories', { name: categoryName });
        setCategories((prev) => [...prev, res.data]);
      }
      setCategoryName('');
      setEditingCategory(null);
      toast.success(editingCategory ? 'Kategori diperbarui.' : 'Kategori baru ditambahkan.');
    } catch (err) {
      toast.error('Gagal menyimpan kategori: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (category) => {
    const confirmed = await confirm({
      title: 'Hapus kategori?',
      message: `Kategori "${category.name}" akan dihapus. Kategori yang masih memiliki produk tidak dapat dihapus.`,
      confirmLabel: 'Ya, hapus',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await api.delete(`/categories/${category.id}`);
      setCategories((prev) => prev.filter((c) => c.id !== category.id));
      toast.success(`Kategori "${category.name}" berhasil dihapus.`);
    } catch (err) {
      toast.error('Gagal menghapus kategori: ' + err.message);
    }
  };

  return (
    <div className="space-y-3 pb-28">
      {/* Header */}
      <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-gray-900">Manajemen menu</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-gray-500">
              Kelola menu, kategori, harga, dan status ketersediaan
            </p>
          </div>

          {isAdmin && (
            <div className="flex shrink-0 gap-1.5">
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(true)}
                className="app-secondary min-h-9 px-2.5"
                title="Kelola kategori"
                aria-label="Kelola kategori menu"
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Kategori</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenProductModal(null)}
                className="app-primary min-h-9 px-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Cari menu"
            placeholder="Cari nama atau kode menu..."
            className="app-input pl-9"
          />
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto" role="group" aria-label="Filter kategori">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            aria-pressed={selectedCategory === 'all'}
            className={`app-chip ${selectedCategory === 'all' ? 'app-chip-active' : ''}`}
          >
            Semua
            <span className="app-num opacity-75">{products.length}</span>
          </button>
          {categories.map((c) => (
            <button
              type="button"
              key={c.id}
              onClick={() => setSelectedCategory(c.id.toString())}
              aria-pressed={selectedCategory === c.id.toString()}
              className={`app-chip ${selectedCategory === c.id.toString() ? 'app-chip-active' : ''}`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </section>

      {/* Product list */}
      {loading ? (
        <div className="space-y-2.5" aria-hidden="true">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-24 animate-pulse rounded-xl border border-gray-200 bg-white" />
          ))}
          <p className="sr-only" role="status">Memuat menu...</p>
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-red-200 bg-white p-6 py-16 text-center">
          <AlertCircle className="mx-auto mb-2 h-8 w-8 text-red-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-gray-900">Data menu gagal dimuat</p>
          <p className="mt-1 text-xs text-gray-500">{loadError}</p>
          <button
            type="button"
            onClick={loadData}
            className="app-secondary mt-4 min-h-9 px-3"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Coba lagi
          </button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-6 py-16 text-center">
          <Utensils className="mx-auto mb-2 h-8 w-8 text-gray-300" aria-hidden="true" />
          <p className="text-xs font-medium text-gray-700">Belum ada menu di kategori ini</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredProducts.map((p) => (
            <div
              key={p.id}
              className={`rounded-xl border bg-white p-3.5 ${!p.is_available ? 'border-gray-200 bg-gray-50/70' : 'border-gray-200'}`}
            >
              <div className="flex items-start gap-3">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-gray-100">
                  <div className="grid h-full w-full place-items-center text-gray-400">
                    <Utensils className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                  </div>
                  {p.image && (
                    <img
                      src={mediaUrl(p.image)}
                      alt=""
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className={`absolute inset-0 h-full w-full object-cover ${!p.is_available ? 'opacity-60 grayscale' : ''}`}
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className={`text-xs font-medium text-gray-900 sm:text-sm ${!p.is_available ? 'text-gray-500' : ''}`}>
                    {p.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {p.category?.name}
                    {p.code ? ` · ${p.code}` : ''}
                  </p>
                  {p.description && (
                    <p className="mt-0.5 line-clamp-1 text-xs text-gray-500">
                      {p.description}
                    </p>
                  )}
                </div>

                <div className="shrink-0 text-right">
                  <p className="app-num text-sm font-semibold text-gray-900">
                    {formatRupiah(p.price)}
                  </p>
                  {isAdmin && p.cost_price && (
                    <p className="app-num text-xs text-gray-500">
                      Modal {formatRupiah(p.cost_price)}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2.5">
                <button
                  type="button"
                  onClick={() => handleToggleAvailability(p)}
                  aria-pressed={p.is_available}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-50"
                  title="Ubah status ketersediaan"
                >
                  {p.is_available ? (
                    <ToggleRight className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <ToggleLeft className="h-4 w-4 text-red-700" aria-hidden="true" />
                  )}
                  <span>{p.is_available ? 'Tersedia' : 'Stok habis'}</span>
                </button>

                {isAdmin && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenProductModal(p)}
                      aria-label={`Edit menu ${p.name}`}
                      className="grid h-9 w-9 place-items-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-800"
                      title="Edit menu"
                    >
                      <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(p.id, p.name)}
                      aria-label={`Hapus menu ${p.name}`}
                      className="grid h-9 w-9 place-items-center rounded-lg text-gray-400 transition-colors hover:bg-red-50 hover:text-red-700"
                      title="Hapus menu"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Product form modal */}
      <Modal
        open={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        labelledBy="product-modal-title"
        panelClassName="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-lg"
      >
        <div className="flex items-center justify-between gap-2 border-b border-gray-200 p-4">
          <h3 id="product-modal-title" className="text-sm font-semibold text-gray-900">
            {editingProduct ? 'Edit menu' : 'Tambah menu'}
          </h3>
          <button
            type="button"
            onClick={() => setIsProductModalOpen(false)}
            aria-label="Tutup form menu"
            className="grid h-9 w-9 place-items-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSaveProduct} className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
          {modalError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
              {modalError}
            </div>
          )}

          <div>
            <label htmlFor="product-name" className="mb-1 block font-semibold text-gray-700">
              Nama menu
            </label>
            <input
              id="product-name"
              type="text"
              required
              placeholder="Cth: Menu spesial kuah pedas"
              value={productForm.name}
              onChange={(e) =>
                setProductForm({ ...productForm, name: e.target.value })
              }
              className="app-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="product-category" className="mb-1 block font-semibold text-gray-700">
                Kategori
              </label>
              <select
                id="product-category"
                value={productForm.category_id}
                onChange={(e) =>
                  setProductForm({ ...productForm, category_id: e.target.value })
                }
                className="app-input"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="product-code" className="mb-1 block font-semibold text-gray-700">
                Kode menu
              </label>
              <input
                id="product-code"
                type="text"
                placeholder="Cth: BAC-05"
                value={productForm.code}
                onChange={(e) =>
                  setProductForm({ ...productForm, code: e.target.value })
                }
                className="app-input font-mono uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="product-price" className="mb-1 block font-semibold text-gray-700">
                Harga jual (Rp)
              </label>
              <input
                id="product-price"
                type="number"
                inputMode="numeric"
                required
                min="0"
                step="500"
                placeholder="18000"
                value={productForm.price}
                onChange={(e) =>
                  setProductForm({ ...productForm, price: e.target.value })
                }
                className="app-input app-num font-semibold"
              />
            </div>

            <div>
              <label htmlFor="product-cost" className="mb-1 block font-semibold text-gray-700">
                Harga modal (Rp)
              </label>
              <input
                id="product-cost"
                type="number"
                inputMode="numeric"
                min="0"
                step="500"
                placeholder="11000"
                value={productForm.cost_price}
                onChange={(e) =>
                  setProductForm({ ...productForm, cost_price: e.target.value })
                }
                className="app-input app-num"
              />
            </div>
          </div>

          <div>
            <label htmlFor="product-description" className="mb-1 block font-semibold text-gray-700">
              Deskripsi atau komposisi
            </label>
            <textarea
              id="product-description"
              rows="2"
              placeholder="Topping, bumbu khas, atau catatan menu..."
              value={productForm.description}
              onChange={(e) =>
                setProductForm({ ...productForm, description: e.target.value })
              }
              className="app-input"
            />
          </div>

          <div>
            <span className="mb-1 block font-semibold text-gray-700">Foto menu</span>
            <div className="flex items-center gap-3">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50">
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Pratinjau foto menu"
                    onError={() => setImagePreview(null)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center text-gray-400">
                    <ImagePlus className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
                  </div>
                )}
              </div>

              <div className="min-w-0 space-y-1.5">
                <input
                  ref={fileInputRef}
                  id="product-image"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePickImage}
                  className="sr-only"
                />
                <label
                  htmlFor="product-image"
                  className="app-secondary min-h-9 cursor-pointer px-2.5"
                >
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  {imagePreview ? 'Ganti foto' : 'Pilih foto'}
                </label>
                {imagePreview && (
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    Hapus foto
                  </button>
                )}
                <p className="text-xs text-gray-500">
                  JPG, PNG, atau WEBP. Maks {MAX_IMAGE_MB} MB, rasio 1:1 paling pas.
                </p>
              </div>
            </div>
          </div>

          <label htmlFor="product-available" className="flex cursor-pointer items-center gap-2 pt-1">
            <input
              id="product-available"
              type="checkbox"
              checked={productForm.is_available}
              onChange={(e) =>
                setProductForm({ ...productForm, is_available: e.target.checked })
              }
              className="h-4 w-4 rounded-sm accent-amber-700"
            />
            <span className="font-medium text-gray-800">
              Tersedia untuk dipesan di kasir
            </span>
          </label>

          <div className="flex gap-2 pt-3">
            <button
              type="button"
              onClick={() => setIsProductModalOpen(false)}
              className="app-secondary min-h-11 flex-1"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="app-primary min-h-11 flex-1 text-xs"
            >
              {saving ? 'Menyimpan...' : 'Simpan menu'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Category manager modal */}
      <Modal
        open={isCategoryModalOpen}
        onClose={() => {
          setIsCategoryModalOpen(false);
          setEditingCategory(null);
          setCategoryName('');
        }}
        labelledBy="category-modal-title"
        panelClassName="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-lg"
      >
        <div className="flex items-center justify-between gap-2 border-b border-gray-200 p-4">
          <h3 id="category-modal-title" className="text-sm font-semibold text-gray-900">Kelola kategori</h3>
          <button
            type="button"
            onClick={() => {
              setIsCategoryModalOpen(false);
              setEditingCategory(null);
              setCategoryName('');
            }}
            aria-label="Tutup kelola kategori"
            className="grid h-9 w-9 place-items-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
          <form onSubmit={handleSaveCategory} className="space-y-2">
            <label htmlFor="category-name" className="block font-semibold text-gray-700">
              {editingCategory ? 'Edit kategori' : 'Tambah kategori'}
            </label>
            <div className="flex gap-2">
              <input
                id="category-name"
                type="text"
                required
                placeholder="Nama kategori, cth: Paket hemat"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                className="app-input flex-1"
              />
              <button
                type="submit"
                disabled={saving}
                className="app-primary min-h-11 shrink-0 px-3 text-xs"
              >
                {editingCategory ? 'Simpan' : 'Tambah'}
              </button>
              {editingCategory && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCategory(null);
                    setCategoryName('');
                  }}
                  className="app-secondary min-h-11 shrink-0 px-2.5"
                >
                  Batal
                </button>
              )}
            </div>
          </form>

          <div className="space-y-1 border-t border-gray-200 pt-3">
            <p className="mb-2 font-semibold text-gray-700">Kategori saat ini</p>
            {categories.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-gray-50 p-2.5"
              >
                <div className="min-w-0">
                  <span className="font-medium text-gray-900">{c.name}</span>
                  <span className="app-num ml-2 text-xs text-gray-500">
                    {c.products_count || 0} produk
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(c);
                      setCategoryName(c.name);
                    }}
                    aria-label={`Edit kategori ${c.name}`}
                    className="grid h-9 w-9 place-items-center rounded-lg text-gray-500 hover:bg-amber-50 hover:text-amber-800"
                  >
                    <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(c)}
                    aria-label={`Hapus kategori ${c.name}`}
                    className="grid h-9 w-9 place-items-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
