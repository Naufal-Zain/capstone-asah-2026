import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatRupiah } from '../utils/formatters';
import {
  Plus,
  Edit2,
  Trash2,
  Check,
  X,
  AlertCircle,
  FolderPlus,
  ToggleLeft,
  ToggleRight,
  Search,
  Utensils,
  Layers,
} from 'lucide-react';

export default function Products() {
  const { isAdmin } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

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

  // Category Modal State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [editingCategory, setEditingCategory] = useState(null);

  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  const loadData = async () => {
    setLoading(true);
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
      alert('Gagal mengubah status ketersediaan: ' + err.message);
    }
  };

  // Open Create/Edit Product Modal
  const handleOpenProductModal = (product = null) => {
    setModalError('');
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
    }
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSaving(true);
    setModalError('');

    try {
      const payload = {
        name: productForm.name,
        category_id: Number(productForm.category_id),
        code: productForm.code || null,
        price: Number(productForm.price),
        cost_price: productForm.cost_price ? Number(productForm.cost_price) : null,
        description: productForm.description || null,
        is_available: Boolean(productForm.is_available),
      };

      if (editingProduct) {
        const res = await api.put(`/products/${editingProduct.id}`, payload);
        setProducts((prev) =>
          prev.map((p) => (p.id === editingProduct.id ? res.data : p))
        );
      } else {
        const res = await api.post('/products', payload);
        setProducts((prev) => [res.data, ...prev]);
      }

      setIsProductModalOpen(false);
    } catch (err) {
      setModalError(err.message || 'Gagal menyimpan produk.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (id, name) => {
    if (!window.confirm(`Hapus menu "${name}"?`)) return;
    try {
      await api.delete(`/products/${id}`);
      setProducts((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      alert('Gagal menghapus produk: ' + err.message);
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
    } catch (err) {
      alert('Gagal menyimpan kategori: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (category) => {
    if (
      !window.confirm(
        `Hapus kategori "${category.name}"? Kategori yang memiliki produk tidak dapat dihapus.`
      )
    )
      return;
    try {
      await api.delete(`/categories/${category.id}`);
      setCategories((prev) => prev.filter((c) => c.id !== category.id));
    } catch (err) {
      alert('Gagal: ' + err.message);
    }
  };

  return (
    <div className="space-y-4 pb-28">
      {/* Header & Quick Action */}
      <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-gray-900">Manajemen Menu</h2>
            <p className="text-[11px] text-gray-500">
              Kelola menu baso aci, minuman, topping & status ketersediaan
            </p>
          </div>

          {isAdmin && (
            <div className="flex gap-1.5">
              <button
                onClick={() => setIsCategoryModalOpen(true)}
                className="py-2 px-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs flex items-center gap-1 transition-all"
                title="Kelola Kategori"
              >
                <Layers className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Kategori</span>
              </button>
              <button
                onClick={() => handleOpenProductModal(null)}
                className="py-2 px-3 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold rounded-xl text-xs flex items-center gap-1 shadow-xs transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Menu</span>
              </button>
            </div>
          )}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari menu..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
          />
        </div>

        {/* Category horizontal filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
              selectedCategory === 'all'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
            }`}
          >
            Semua ({products.length})
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedCategory(c.id.toString())}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                selectedCategory === c.id.toString()
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* Product List */}
      {loading ? (
        <div className="py-20 text-center text-xs text-gray-400">
          <div className="w-6 h-6 border-2 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          Memuat menu...
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="py-16 text-center text-gray-400 bg-white rounded-3xl border border-dashed border-gray-200 p-6">
          <Utensils className="w-10 h-10 mx-auto text-gray-300 mb-2" />
          <p className="text-xs font-medium">Belum ada menu di kategori ini</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredProducts.map((p) => (
            <div
              key={p.id}
              className={`bg-white rounded-2xl p-3.5 border shadow-2xs transition-all ${
                !p.is_available ? 'border-red-200 bg-gray-50/50' : 'border-gray-100'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-xs sm:text-sm text-gray-900">
                      {p.name}
                    </h3>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${
                        p.is_available
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {p.is_available ? 'Tersedia' : 'Habis'}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Kategori: {p.category?.name} {p.code ? `• Kode: ${p.code}` : ''}
                  </p>
                  {p.description && (
                    <p className="text-[10px] text-gray-400 mt-0.5 line-clamp-1">
                      {p.description}
                    </p>
                  )}
                </div>

                <div className="text-right">
                  <p className="text-sm font-black text-amber-800">
                    {formatRupiah(p.price)}
                  </p>
                  {isAdmin && p.cost_price && (
                    <p className="text-[10px] text-gray-400">
                      Modal: {formatRupiah(p.cost_price)}
                    </p>
                  )}
                </div>
              </div>

              {/* Action bar: Toggle Availability & Admin Edit/Delete */}
              <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between">
                <button
                  onClick={() => handleToggleAvailability(p)}
                  className={`text-xs font-semibold flex items-center gap-1.5 px-2.5 py-1 rounded-xl transition-all ${
                    p.is_available
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-red-50 text-red-700 hover:bg-red-100'
                  }`}
                  title="Klik untuk ubah status ketersediaan menu"
                >
                  {p.is_available ? (
                    <ToggleRight className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <ToggleLeft className="w-4 h-4 text-red-600" />
                  )}
                  <span>Status: {p.is_available ? 'Tersedia' : 'Stok Habis'}</span>
                </button>

                {isAdmin && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenProductModal(p)}
                      className="p-1.5 text-gray-600 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors"
                      title="Edit Menu"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteProduct(p.id, p.name)}
                      className="p-1.5 text-gray-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                      title="Hapus Menu"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Product Form Modal (Admin) */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-bold text-sm text-gray-900">
                {editingProduct ? 'Edit Menu' : 'Tambah Menu Baru'}
              </h3>
              <button
                onClick={() => setIsProductModalOpen(false)}
                className="p-1 rounded-full bg-gray-100 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-4 overflow-y-auto flex-1 space-y-3 text-xs">
              {modalError && (
                <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs">
                  {modalError}
                </div>
              )}

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Nama Menu (Wajib)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Cth: Baso Aci Spesial Kuah Pedas"
                  value={productForm.name}
                  onChange={(e) =>
                    setProductForm({ ...productForm, name: e.target.value })
                  }
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Kategori (Wajib)
                  </label>
                  <select
                    value={productForm.category_id}
                    onChange={(e) =>
                      setProductForm({ ...productForm, category_id: e.target.value })
                    }
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Kode Menu / SKU (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Cth: BAC-05"
                    value={productForm.code}
                    onChange={(e) =>
                      setProductForm({ ...productForm, code: e.target.value })
                    }
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl uppercase font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Harga Jual (Rp) (Wajib)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="18000"
                    value={productForm.price}
                    onChange={(e) =>
                      setProductForm({ ...productForm, price: e.target.value })
                    }
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl font-bold font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Harga Modal (Rp) (Opsional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="11000"
                    value={productForm.cost_price}
                    onChange={(e) =>
                      setProductForm({ ...productForm, cost_price: e.target.value })
                    }
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Deskripsi / Komposisi (Opsional)
                </label>
                <textarea
                  rows="2"
                  placeholder="Isi topping, bumbu khas, atau keunggulan menu..."
                  value={productForm.description}
                  onChange={(e) =>
                    setProductForm({ ...productForm, description: e.target.value })
                  }
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.is_available}
                    onChange={(e) =>
                      setProductForm({ ...productForm, is_available: e.target.checked })
                    }
                    className="w-4 h-4 text-amber-600 rounded-sm"
                  />
                  <span className="font-semibold text-gray-800">
                    Menu tersedia untuk dipesan di kasir
                  </span>
                </label>
              </div>

              <div className="pt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-300 font-semibold text-gray-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-xs disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Menu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Manager Modal (Admin) */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-bold text-sm text-gray-900">Kelola Kategori Menu</h3>
              <button
                onClick={() => {
                  setIsCategoryModalOpen(false);
                  setEditingCategory(null);
                  setCategoryName('');
                }}
                className="p-1 rounded-full bg-gray-100 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 space-y-4 text-xs">
              <form onSubmit={handleSaveCategory} className="space-y-2">
                <label className="block font-semibold text-gray-700">
                  {editingCategory ? 'Edit Kategori:' : 'Tambah Kategori Baru:'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Nama kategori (cth: Paket Hemat)..."
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    className="flex-1 p-2 bg-gray-50 border border-gray-200 rounded-xl"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shrink-0"
                  >
                    {editingCategory ? 'Update' : 'Tambah'}
                  </button>
                  {editingCategory && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCategory(null);
                        setCategoryName('');
                      }}
                      className="py-2 px-2.5 bg-gray-200 text-gray-700 rounded-xl"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>

              <div className="space-y-1 pt-2 border-t border-gray-100">
                <p className="font-bold text-gray-700 mb-2">Daftar Kategori Saat Ini:</p>
                {categories.map((c) => (
                  <div
                    key={c.id}
                    className="p-2.5 bg-gray-50 rounded-xl flex items-center justify-between"
                  >
                    <div>
                      <span className="font-semibold text-gray-900">{c.name}</span>
                      <span className="text-[10px] text-gray-400 ml-2">
                        ({c.products_count || 0} produk)
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setEditingCategory(c);
                          setCategoryName(c.name);
                        }}
                        className="p-1 text-gray-500 hover:text-amber-600"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteCategory(c)}
                        className="p-1 text-gray-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
