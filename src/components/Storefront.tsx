import React, { useMemo, useState } from 'react';
import {
  Clock,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Store,
  Tag,
  Truck,
  Users,
} from 'lucide-react';
import { CartItem, Kategori, PengaturanMap, Produk, PromoProduk, Voucher } from '../types';
import { formatRupiah } from '../utils/format';
import {
  HERO_IMAGE_PATH,
  getFallbackProductImage,
  getResponsiveImageProps,
  normalizeImageUrl,
  resolveProductImage,
} from '../utils/productImages';
import { DynamicIcon } from './DynamicIcon';

interface StorefrontProps {
  loading: boolean;
  pengaturan: PengaturanMap;
  kategori: Kategori[];
  produk: Produk[];
  voucher: Voucher[];
  cart: CartItem[];
  outsideSurabaya: boolean;
  onAddToCart: (kode: string) => void;
  onUpdateQty: (kode: string, qty: number) => void;
  onOpenCart: (voucherCode?: string) => void;
  onOpenTrack: () => void;
}

export const Storefront: React.FC<StorefrontProps> = ({
  loading,
  pengaturan,
  kategori,
  produk,
  voucher,
  cart,
  outsideSurabaya,
  onAddToCart,
  onUpdateQty,
  onOpenCart,
  onOpenTrack,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('ALL');

  const promoProdukMap = useMemo<Record<string, PromoProduk>>(() => {
    try {
      return JSON.parse(pengaturan.promo_produk_json || '{}') as Record<string, PromoProduk>;
    } catch {
      return {};
    }
  }, [pengaturan.promo_produk_json]);

  const catNameMap = useMemo(() => {
    const m: Record<string, string> = {};
    kategori.forEach((k) => {
      m[k.id] = k.nama;
    });
    return m;
  }, [kategori]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return produk.filter((p) => {
      if (selectedCat !== 'ALL' && p.id_kategori !== selectedCat) return false;
      if (
        q &&
        !p.nama.toLowerCase().includes(q) &&
        !p.kode.toLowerCase().includes(q) &&
        !(p.deskripsi || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [produk, selectedCat, searchQuery]);

  const cartStats = useMemo(() => {
    let count = 0;
    let total = 0;
    cart.forEach((item) => {
      const prod = produk.find((p) => p.kode === item.kode);
      if (prod) {
        count += item.qty;
        total += item.qty * prod.harga_jual;
      }
    });
    return { count, total };
  }, [cart, produk]);

  const tokoTutup = pengaturan.toko_buka === 'FALSE';
  const disableBuying = outsideSurabaya || tokoTutup;
  const primaryColor = pengaturan.warna_utama || '#0F766E';
  const biayaAntar = Number(pengaturan.biaya_antar || 5000);
  const minGratisAntar = Number(pengaturan.minimal_belanja_antar || 50000);

  return (
    <div className="pb-28">
      {/* Peringatan Luar Surabaya */}
      {outsideSurabaya && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-4">
          <div className="max-w-7xl mx-auto flex items-center gap-3 text-amber-950">
            <MapPin className="w-6 h-6 shrink-0 text-amber-700" />
            <p className="text-base font-medium">
              Mohon maaf, Toko PKK Kelurahan Ampel saat ini hanya melayani warga Kota Surabaya. Anda tetap dapat melihat katalog produk, namun tombol beli dinonaktifkan.
            </p>
          </div>
        </div>
      )}

      {/* Pemberitahuan Toko Tutup */}
      {tokoTutup && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-4">
          <div className="max-w-7xl mx-auto flex items-center gap-3 text-red-900">
            <Store className="w-6 h-6 shrink-0 text-red-700" />
            <p className="text-base font-medium">
              Toko sedang tutup sementara (Jam operasional {pengaturan.jam_buka} – {pengaturan.jam_tutup} WIB).
            </p>
          </div>
        </div>
      )}

      {/* Hero Storefront + Strip Info Layanan */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-4">
        <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-xs">
          <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center space-y-5 bg-gradient-to-br from-white via-white to-slate-50/90">
            <div className="text-sm font-semibold text-slate-600 flex flex-wrap items-center gap-2">
              <span style={{ color: primaryColor }}>TP PKK Kelurahan Ampel</span>
              <span aria-hidden="true">·</span>
              <span>Khusus Warga Kota Surabaya</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 leading-[1.14] text-balance">
              {pengaturan.teks_banner || 'Jajanan, Sambal & Kerajinan Asli Warga Kelurahan Ampel'}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
              {pengaturan.pengumuman ||
                'Belanja produk titip jual UMKM warga binaan PKK. Ambil di Balai Kelurahan Ampel atau diantar ke rumah.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#katalog-produk"
                style={{ backgroundColor: primaryColor }}
                className="min-h-[48px] px-6 py-3 rounded-xl text-white font-semibold text-base inline-flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap shadow-xs"
              >
                <ShoppingBag className="w-5 h-5" />
                <span>Mulai Belanja</span>
              </a>
              <button
                type="button"
                onClick={onOpenTrack}
                className="min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-base inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Search className="w-5 h-5 text-slate-500" />
                <span>Lacak Pesanan</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 h-44 sm:h-64 lg:h-auto lg:min-h-[400px] bg-slate-100 relative overflow-hidden">
            <img
              src={normalizeImageUrl(pengaturan.banner_url, 640) || HERO_IMAGE_PATH}
              {...getResponsiveImageProps(pengaturan.banner_url, 'hero')}
              alt={pengaturan.nama_toko}
              referrerPolicy="no-referrer"
              decoding="async"
              fetchPriority="high"
              onError={(e) => {
                if (e.currentTarget.src !== HERO_IMAGE_PATH) {
                  e.currentTarget.removeAttribute('srcset');
                  e.currentTarget.src = HERO_IMAGE_PATH;
                }
              }}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Strip Informasi Toko Ringkas */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
            <Clock className="w-6 h-6 shrink-0" style={{ color: primaryColor }} />
            <div>
              <p className="font-bold text-slate-900 text-base">
                Buka {pengaturan.jam_buka} – {pengaturan.jam_tutup} WIB
              </p>
              <p className="text-sm text-slate-600">Ambil langsung di Balai Kelurahan</p>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
            <Truck className="w-6 h-6 shrink-0" style={{ color: primaryColor }} />
            <div>
              <p className="font-bold text-slate-900 text-base">
                {minGratisAntar > 0
                  ? `Gratis Antar Min. ${formatRupiah(minGratisAntar)}`
                  : `Antar Surabaya ${formatRupiah(biayaAntar)}`}
              </p>
              <p className="text-sm text-slate-600">
                Tarif reguler {formatRupiah(biayaAntar)} se-Surabaya
              </p>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
            <Users className="w-6 h-6 shrink-0" style={{ color: primaryColor }} />
            <div>
              <p className="font-bold text-slate-900 text-base">
                {produk.length > 0 ? `${produk.length} Produk UMKM Warga` : 'Produk Warga Ampel'}
              </p>
              <p className="text-sm text-slate-600">Titip jual amanah warga binaan PKK</p>
            </div>
          </div>
        </div>
      </section>

      {/* Kartu Promo Beranda (cukup diklik untuk dipakai) */}
      {voucher.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {voucher.map((v) => (
              <button
                key={v.kode}
                type="button"
                onClick={() => onOpenCart(v.kode)}
                className="text-left p-4 rounded-2xl bg-amber-50/80 border border-amber-200 hover:bg-amber-100/80 transition-colors flex items-center justify-between gap-4 min-h-[68px]"
              >
                <div className="flex items-start gap-3">
                  <Tag className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-base text-slate-900">{v.nama_promo}</p>
                    <p className="text-sm text-amber-900">
                      Kode <span className="font-mono-num font-bold">{v.kode}</span> · Klik untuk langsung pakai
                    </p>
                  </div>
                </div>
                <span className="text-sm font-bold text-amber-800 whitespace-nowrap shrink-0">
                  Pakai Promo →
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Pencarian & Kategori Bergambar */}
      <section id="katalog-produk" className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Daftar Produk Warga</h2>
            <p className="text-base text-slate-600 mt-1">
              Pilih jajanan, kue, sambal, atau kerajinan karya warga Kelurahan Ampel.
            </p>
          </div>
          <div className="relative w-full md:w-96">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kripik, sambal, kue, suvenir..."
              className="w-full min-h-[48px] pl-11 pr-4 py-3 text-base rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        {/* Tombol Filter Kategori */}
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCat('ALL')}
            style={selectedCat === 'ALL' ? { backgroundColor: primaryColor } : undefined}
            className={`min-h-[46px] px-4 py-2.5 rounded-xl font-semibold text-base inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              selectedCat === 'ALL'
                ? 'text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Store className="w-5 h-5" />
            <span>Semua Produk ({produk.length})</span>
          </button>
          {kategori.map((cat) => {
            const active = selectedCat === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCat(cat.id)}
                style={active ? { backgroundColor: primaryColor } : undefined}
                className={`min-h-[46px] px-4 py-2.5 rounded-xl font-semibold text-base inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <DynamicIcon name={cat.ikon} className="w-5 h-5" />
                <span>{cat.nama}</span>
              </button>
            );
          })}
        </div>

        {/* Grid Produk */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="bg-white border border-slate-200 rounded-2xl overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-4 bg-slate-200 rounded w-1/3" />
                  <div className="h-6 bg-slate-200 rounded w-3/4" />
                  <div className="h-7 bg-slate-200 rounded w-1/2" />
                  <div className="h-12 bg-slate-200 rounded-xl w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
            <p className="text-lg font-bold text-slate-800">Produk tidak ditemukan</p>
            <p className="text-base text-slate-600">Coba kata kunci lain atau tampilkan semua produk.</p>
            {(searchQuery || selectedCat !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCat('ALL');
                }}
                className="min-h-[46px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-800"
              >
                Tampilkan Semua Produk
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((p) => {
              const outOfStock = p.stok <= 0;
              const promo = promoProdukMap[p.kode];
              const isPromoActive = promo && Number(promo.harga_coret) > p.harga_jual;
              const qtyInCart = cart.find((c) => c.kode === p.kode)?.qty || 0;

              return (
                <article
                  key={p.kode}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="relative aspect-[16/10] sm:aspect-[4/3] bg-slate-100 overflow-hidden">
                    <img
                      src={resolveProductImage(p.kode, p.foto_url, p.id_kategori, 480)}
                      {...getResponsiveImageProps(p.foto_url, 'card')}
                      alt={p.nama}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const fb = getFallbackProductImage(p.kode, p.id_kategori);
                        if (e.currentTarget.src !== fb) {
                          e.currentTarget.removeAttribute('srcset');
                          e.currentTarget.src = fb;
                        }
                      }}
                      className={`w-full h-full object-cover ${outOfStock ? 'opacity-50 grayscale' : ''}`}
                    />
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center flex-wrap gap-2 text-sm text-slate-500">
                        <span>{catNameMap[p.id_kategori] || 'Produk UMKM'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{p.satuan}</span>
                        {isPromoActive && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-amber-700">Promo</span>
                          </>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 leading-snug">{p.nama}</h3>
                      {p.deskripsi && (
                        <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">{p.deskripsi}</p>
                      )}
                      <div className="pt-1 flex items-baseline gap-2.5 flex-wrap">
                        <span className="text-xl font-extrabold font-mono-num text-slate-900">
                          {formatRupiah(p.harga_jual)}
                        </span>
                        {isPromoActive && (
                          <span className="text-base line-through text-slate-400 font-mono-num">
                            {formatRupiah(promo.harga_coret)}
                          </span>
                        )}
                      </div>
                      <p className={`text-sm font-medium ${outOfStock ? 'text-red-700' : 'text-slate-600'}`}>
                        {outOfStock ? 'Stok habis' : `Tersedia ${p.stok} ${p.satuan}`}
                      </p>
                    </div>

                    {qtyInCart > 0 && !outOfStock && !disableBuying ? (
                      <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-xl p-1.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(p.kode, qtyInCart - 1)}
                          aria-label={`Kurangi ${p.nama}`}
                          className="w-11 h-11 rounded-lg bg-white border border-emerald-200 text-emerald-900 hover:bg-emerald-100 flex items-center justify-center transition-colors"
                        >
                          <Minus className="w-5 h-5" />
                        </button>
                        <span className="font-bold text-base text-emerald-950 font-mono-num text-center px-2">
                          {qtyInCart} di keranjang
                        </span>
                        <button
                          type="button"
                          disabled={qtyInCart >= p.stok}
                          onClick={() => onAddToCart(p.kode)}
                          aria-label={`Tambah ${p.nama}`}
                          className="w-11 h-11 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-400 flex items-center justify-center transition-colors"
                        >
                          <Plus className="w-5 h-5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={outOfStock || disableBuying}
                        onClick={() => onAddToCart(p.kode)}
                        style={!outOfStock && !disableBuying ? { backgroundColor: '#15803D' } : undefined}
                        className="w-full min-h-[48px] px-4 py-3 rounded-xl font-bold text-base inline-flex items-center justify-center gap-2 transition-opacity disabled:bg-slate-200 disabled:text-slate-500 text-white hover:opacity-95"
                      >
                        <Plus className="w-5 h-5" />
                        <span>
                          {outOfStock ? 'Habis' : outsideSurabaya ? 'Khusus Surabaya' : 'Tambah ke Keranjang'}
                        </span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Tombol Keranjang Melayang di Bawah Layar (saat ada barang) */}
      {cartStats.count > 0 && (
        <div className="fixed bottom-4 left-4 right-4 z-40 max-w-xl mx-auto">
          <button
            type="button"
            onClick={() => onOpenCart()}
            style={{ backgroundColor: primaryColor }}
            className="w-full min-h-[54px] px-5 py-3 rounded-2xl text-white shadow-lg flex items-center justify-between gap-4 hover:opacity-95 transition-opacity"
          >
            <div className="flex items-center gap-3">
              <ShoppingCart className="w-6 h-6 shrink-0" />
              <span className="font-bold text-base sm:text-lg whitespace-nowrap">
                Keranjang ({cartStats.count} barang)
              </span>
            </div>
            <span className="font-extrabold text-lg sm:text-xl font-mono-num whitespace-nowrap">
              {formatRupiah(cartStats.total)} →
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
