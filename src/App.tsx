/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Clock, MapPin, MessageCircle, ShoppingCart } from 'lucide-react';
import { callApi, isDemoPreviewActive, isDemoToken, setDemoPreviewActive } from './api/client';
import { LoginScreen } from './components/admin/LoginModal';
import { CheckoutFlow } from './components/CheckoutFlow';
import { OrderTracker } from './components/OrderTracker';
import { Storefront } from './components/Storefront';
import { CartItem, Pesanan, PublicDataResponse, SessionUser } from './types';
import { getWhatsAppUrl } from './utils/format';
import { normalizeImageUrl } from './utils/productImages';
import { removeQuickAccess } from './utils/quickAccess';
import { isInsideSurabaya } from './utils/surabaya';

const AdminWorkspace = lazy(() =>
  import('./components/admin/AdminWorkspace').then((m) => ({ default: m.AdminWorkspace }))
);

type ViewMode = 'beranda' | 'keranjang' | 'lacak' | 'pesanan_saya' | 'login' | 'admin';

const CART_STORAGE_KEY = 'toko_pkk_ampel_cart_v1';
const SESSION_STORAGE_KEY = 'toko_pkk_ampel_session_v1';

const DEFAULT_SETTINGS: PublicDataResponse['pengaturan'] = {
  nama_toko: 'Toko PKK Kelurahan Ampel',
  logo_url: '',
  alamat_toko: 'Balai Kelurahan Ampel, Kec. Semampir, Kota Surabaya',
  no_wa_toko: '081234567890',
  qris_payload: '',
  qris_gambar_url: '',
  qris_nama_merchant: 'TOKO PKK KELURAHAN AMPEL',
  batasi_surabaya: 'TRUE',
  biaya_antar: '5000',
  minimal_belanja_antar: '50000',
  jam_buka: '08:00',
  jam_tutup: '17:00',
  toko_buka: 'TRUE',
  warna_utama: '#0F766E',
  teks_banner: 'Jajanan, Sambal & Kerajinan Asli Warga Kelurahan Ampel',
  pengumuman: 'Pesan mudah dari rumah. Ambil di Balai Kelurahan Ampel atau diantar khusus wilayah Surabaya.',
};

function resolveRouteFromHash(hasSession: boolean): { view: ViewMode; adminMenu?: string } | null {
  const h = window.location.hash.replace(/^#/, '').toLowerCase().trim();
  if (h === 'petugas' || h === 'masuk' || h === 'login') {
    return { view: hasSession ? 'admin' : 'login' };
  }
  if (h === 'admin') {
    return { view: hasSession ? 'admin' : 'login' };
  }
  if (h === 'kasir') {
    return { view: hasSession ? 'admin' : 'login', adminMenu: 'op_kasir' };
  }
  if (h === 'lacak') {
    return { view: 'lacak' };
  }
  if (h === 'pesanan') {
    return { view: 'pesanan_saya' };
  }
  return null;
}

export default function App() {
  const [session, setSession] = useState<SessionUser | null>(() => {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SessionUser) : null;
    } catch {
      return null;
    }
  });

  const [initialAdminMenu, setInitialAdminMenu] = useState<string>(() => {
    const route = resolveRouteFromHash(false);
    return route?.adminMenu || 'op_dashboard';
  });

  const [view, setView] = useState<ViewMode>(() => {
    const hasSess = Boolean(localStorage.getItem(SESSION_STORAGE_KEY));
    return resolveRouteFromHash(hasSess)?.view || 'beranda';
  });
  const [publicData, setPublicData] = useState<PublicDataResponse | null>(null);
  const [loadingPublic, setLoadingPublic] = useState(true);
  const [publicError, setPublicError] = useState('');

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [outsideSurabaya, setOutsideSurabaya] = useState(false);
  const [voucherToApply, setVoucherToApply] = useState('');
  const [trackOrderId, setTrackOrderId] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [resumeOrder, setResumeOrder] = useState<Pesanan | null>(null);

  const lastPublicFetchRef = useRef<number>(0);

  const loadPublic = useCallback(async () => {
    setPublicError('');
    try {
      const res = await callApi<PublicDataResponse>('get_public_data');
      lastPublicFetchRef.current = Date.now();
      setPublicData(res);
    } catch (e) {
      setPublicError(e instanceof Error ? e.message : 'Gagal memuat toko.');
    } finally {
      setLoadingPublic(false);
    }
  }, []);

  useEffect(() => {
    if (session && isDemoToken(session.token)) {
      setDemoPreviewActive(true);
    }
    loadPublic();
  }, [loadPublic]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        view !== 'admin' &&
        view !== 'login' &&
        Date.now() - lastPublicFetchRef.current > 20000
      ) {
        loadPublic();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [loadPublic, view]);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    const onHashChange = () => {
      const route = resolveRouteFromHash(Boolean(session));
      if (!route) return;
      if (route.adminMenu) setInitialAdminMenu(route.adminMenu);
      setView(route.view);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [session]);

  // Validasi ulang sesi admin bila ada
  useEffect(() => {
    if (!session) return;
    callApi<SessionUser>('cek_sesi', {}, session.token).catch(() => {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      setDemoPreviewActive(false);
      setSession(null);
    });
  }, []);

  // Cek lokasi Surabaya (lapisan 1: Geolocation + GeoJSON Point-in-Polygon)
  useEffect(() => {
    const batasi = publicData?.pengaturan.batasi_surabaya ?? 'TRUE';
    if (batasi !== 'TRUE') {
      setOutsideSurabaya(false);
      return;
    }
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const inside = isInsideSurabaya(pos.coords.latitude, pos.coords.longitude);
        setOutsideSurabaya(!inside);
      },
      () => {
        setOutsideSurabaya(false);
      },
      { timeout: 6000 }
    );
  }, [publicData?.pengaturan.batasi_surabaya]);

  const pengaturan = publicData?.pengaturan || DEFAULT_SETTINGS;
  const primaryColor = pengaturan.warna_utama || '#0F766E';

  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.qty, 0), [cart]);

  const handleAddToCart = (kode: string) => {
    const prod = publicData?.produk.find((p) => p.kode === kode);
    if (!prod || prod.stok <= 0) return;
    setCart((prev) => {
      const existing = prev.find((x) => x.kode === kode);
      if (existing) {
        if (existing.qty >= prod.stok) return prev;
        return prev.map((x) => (x.kode === kode ? { ...x, qty: x.qty + 1 } : x));
      }
      return [...prev, { kode, qty: 1 }];
    });
  };

  const handleUpdateQty = (kode: string, qty: number) => {
    const prod = publicData?.produk.find((p) => p.kode === kode);
    const maxQty = prod ? prod.stok : qty;
    const clamped = Math.min(qty, maxQty);
    if (clamped <= 0) {
      setCart((prev) => prev.filter((x) => x.kode !== kode));
    } else {
      setCart((prev) => prev.map((x) => (x.kode === kode ? { ...x, qty: clamped } : x)));
    }
  };

  const handleLoginSuccess = (ses: SessionUser) => {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(ses));
    setDemoPreviewActive(isDemoToken(ses.token));
    setSession(ses);
    loadPublic();
    setView('admin');
  };

  const handleLogout = async () => {
    if (session) {
      removeQuickAccess(session.id_pengguna);
      await callApi('logout', {}, session.token).catch(() => {});
    }
    setDemoPreviewActive(false);
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setSession(null);
    setView('beranda');
    loadPublic();
  };

  const handleLockAdmin = () => {
    setDemoPreviewActive(false);
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setSession(null);
    setView('login');
  };

  // Mode Panel Operator / Super Admin (lazy-loaded agar halaman pembeli ringan)
  if (view === 'admin' && session) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-slate-600 text-base">
            Memuat panel pengelola...
          </div>
        }
      >
        <AdminWorkspace
          session={session}
          initialMenu={initialAdminMenu}
          onLogout={handleLogout}
          onLockScreen={handleLockAdmin}
          onBackToStore={() => {
            loadPublic();
            setView('beranda');
          }}
        />
      </Suspense>
    );
  }

  const citizenMenus =
    publicData?.menu.filter((m) => m.peran === 'pelanggan' && m.tampil === 'TRUE') || [
      { id_menu: 'beranda', label: 'Belanja', ikon: 'Store', peran: 'pelanggan', tampil: 'TRUE', urutan: 1 },
      { id_menu: 'pesanan_saya', label: 'Pesanan Saya', ikon: 'ClipboardList', peran: 'pelanggan', tampil: 'TRUE', urutan: 2 },
      { id_menu: 'lacak', label: 'Lacak Pesanan', ikon: 'Search', peran: 'pelanggan', tampil: 'TRUE', urutan: 3 },
    ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {isDemoPreviewActive() && (
        <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-xs sm:text-sm text-amber-950 no-print">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Meninjau Mode Demo:</strong> Perubahan foto &amp; pengaturan disimpan sementara di browser.
            </span>
            <div className="flex items-center gap-2">
              {session && (
                <button
                  type="button"
                  onClick={() => setView('admin')}
                  className="px-2.5 py-1 rounded-lg bg-amber-900 text-white font-semibold"
                >
                  Kembali ke Panel Demo
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="px-2.5 py-1 rounded-lg border border-amber-400 bg-white font-semibold"
              >
                Keluar Demo (Mode Live)
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Top Bar 3-Zona */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/90 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zona 1: Brand Wordmark Tunggal */}
          <button
            type="button"
            onClick={() => {
              setResumeOrder(null);
              setView('beranda');
            }}
            className="inline-flex items-center gap-2.5 text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left"
          >
            {pengaturan.logo_url && (
              <img
                src={normalizeImageUrl(pengaturan.logo_url, 160)}
                alt={pengaturan.nama_toko}
                referrerPolicy="no-referrer"
                decoding="async"
                className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
              />
            )}
            <span>{pengaturan.nama_toko}</span>
          </button>

          {/* Zona 2: Navigasi Teks Bersih */}
          <nav className="hidden md:flex items-center gap-7 text-base font-medium text-slate-600">
            {citizenMenus.map((m) => {
              const active = view === m.id_menu;
              return (
                <button
                  key={m.id_menu}
                  type="button"
                  onClick={() => {
                    setResumeOrder(null);
                    setView(m.id_menu as ViewMode);
                  }}
                  style={active ? { color: primaryColor } : undefined}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'font-bold underline underline-offset-8 decoration-2' : 'hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setView(session ? 'admin' : 'login')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {session ? 'Panel Pengelola' : 'Masuk Petugas'}
            </button>
          </nav>

          {/* Zona 3: 1 Tombol Aksi Utama */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setResumeOrder(null);
                setVoucherToApply('');
                setView('keranjang');
              }}
              style={{ backgroundColor: primaryColor }}
              className="min-h-[44px] px-4 sm:px-5 py-2 rounded-xl text-white font-semibold text-sm sm:text-base inline-flex items-center gap-2 whitespace-nowrap shrink-0 hover:opacity-95 transition-opacity shadow-xs"
            >
              <ShoppingCart className="w-5 h-5" />
              <span>Keranjang{cartCount > 0 ? ` (${cartCount})` : ''}</span>
            </button>
          </div>
        </div>

        {/* Navigasi Mobile Ringkas */}
        <div className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-5 overflow-x-auto text-sm font-medium text-slate-600 bg-slate-50/60">
          {citizenMenus.map((m) => {
            const active = view === m.id_menu;
            return (
              <button
                key={m.id_menu}
                type="button"
                onClick={() => {
                  setResumeOrder(null);
                  setView(m.id_menu as ViewMode);
                }}
                style={active ? { color: primaryColor } : undefined}
                className={`whitespace-nowrap shrink-0 py-1 ${active ? 'font-bold' : ''}`}
              >
                {m.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setView(session ? 'admin' : 'login')}
            className="whitespace-nowrap shrink-0 py-1 ml-auto text-slate-700"
          >
            {session ? 'Panel Pengelola' : 'Petugas'}
          </button>
        </div>
      </header>

      {/* Konten Utama */}
      <main className="flex-1">
        {publicError && (
          <div className="max-w-4xl mx-auto px-4 pt-6">
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 flex items-center justify-between gap-4">
              <p className="text-base">{publicError}</p>
              <button
                type="button"
                onClick={loadPublic}
                className="px-4 py-2 rounded-xl bg-red-700 text-white text-sm font-semibold whitespace-nowrap"
              >
                Coba Lagi
              </button>
            </div>
          </div>
        )}

        {view === 'beranda' && (
          <Storefront
            loading={loadingPublic}
            pengaturan={pengaturan}
            kategori={publicData?.kategori || []}
            produk={publicData?.produk || []}
            voucher={publicData?.voucher || []}
            cart={cart}
            outsideSurabaya={outsideSurabaya}
            onAddToCart={handleAddToCart}
            onUpdateQty={handleUpdateQty}
            onOpenCart={(voucherCode) => {
              setResumeOrder(null);
              setVoucherToApply(voucherCode || '');
              setView('keranjang');
            }}
            onOpenTrack={() => {
              setResumeOrder(null);
              setView('lacak');
            }}
          />
        )}

        {view === 'keranjang' && (
          <CheckoutFlow
            cart={cart}
            products={publicData?.produk || []}
            vouchers={publicData?.voucher || []}
            pengaturan={pengaturan}
            initialVoucherCode={voucherToApply}
            resumeOrder={resumeOrder}
            onUpdateQty={handleUpdateQty}
            onClearCart={() => setCart([])}
            onBackToShop={() => {
              setResumeOrder(null);
              setView('beranda');
            }}
            onOrderComplete={(orderId, phone) => {
              setResumeOrder(null);
              setTrackOrderId(orderId);
              setTrackPhone(phone);
              loadPublic();
              setView('lacak');
            }}
          />
        )}

        {(view === 'lacak' || view === 'pesanan_saya') && (
          <OrderTracker
            mode={view}
            initialOrderId={trackOrderId}
            initialPhone={trackPhone}
            pengaturan={pengaturan}
            onBack={() => setView('beranda')}
            onPayNow={(order) => {
              setResumeOrder(order);
              setView('keranjang');
            }}
          />
        )}

        {view === 'login' && (
          <LoginScreen onSuccess={handleLoginSuccess} onCancel={() => setView('beranda')} />
        )}
      </main>

      {/* Footer Bersih */}
      <footer className="bg-white border-t border-slate-200 py-10 px-4 sm:px-6 mt-14 no-print">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-slate-600">
          <div className="space-y-1.5">
            <p className="font-bold text-base text-slate-900">{pengaturan.nama_toko}</p>
            <p className="inline-flex items-start gap-2">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <span>{pengaturan.alamat_toko}</span>
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="font-semibold text-slate-800">Jam Layanan &amp; Pengambilan</p>
            <p className="inline-flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Buka {pengaturan.jam_buka} – {pengaturan.jam_tutup} WIB</span>
            </p>
          </div>
          <div className="space-y-2 md:text-right">
            <p className="font-semibold text-slate-800">Butuh Bantuan?</p>
            <div className="flex flex-wrap md:justify-end gap-3">
              <a
                href={getWhatsAppUrl(pengaturan.no_wa_toko, `Halo ${pengaturan.nama_toko}, saya ingin bertanya tentang produk warga.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:text-emerald-800"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp {pengaturan.no_wa_toko}</span>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
