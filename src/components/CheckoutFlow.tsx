import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Camera,
  CheckCircle2,
  Download,
  MapPin,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react';
import { callApi } from '../api/client';
import { CartItem, CustomerProfile, PengaturanMap, Pesanan, Produk, Voucher } from '../types';
import { fileToCompressedBase64, formatRupiah, isValidIndoPhone } from '../utils/format';
import { normalizeImageUrl, resolveProductImage } from '../utils/productImages';
import { buatQrisDinamis, renderQrisDataUrl } from '../utils/qris';
import { SURABAYA_KECAMATAN } from '../utils/surabaya';

const PROFILE_STORAGE_KEY = 'toko_pkk_ampel_profil_pembeli_v1';

interface CheckoutFlowProps {
  cart: CartItem[];
  products: Produk[];
  vouchers: Voucher[];
  pengaturan: PengaturanMap;
  initialVoucherCode?: string;
  resumeOrder?: Pesanan | null;
  onUpdateQty: (kode: string, qty: number) => void;
  onClearCart: () => void;
  onBackToShop: () => void;
  onOrderComplete: (orderId: string, phone: string) => void;
}

export const CheckoutFlow: React.FC<CheckoutFlowProps> = ({
  cart,
  products,
  vouchers,
  pengaturan,
  initialVoucherCode = '',
  resumeOrder = null,
  onUpdateQty,
  onClearCart,
  onBackToShop,
  onOrderComplete,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(resumeOrder ? 3 : 1);

  // Step 1: Voucher
  const [voucherInput, setVoucherInput] = useState(initialVoucherCode);
  const [appliedVoucher, setAppliedVoucher] = useState<{
    kode: string;
    nama_promo: string;
    diskon: number;
    ongkir_gratis: boolean;
  } | null>(null);
  const [voucherMsg, setVoucherMsg] = useState('');

  // Step 2: Data Pembeli
  const [profile, setProfile] = useState<CustomerProfile>(() => {
    try {
      const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as CustomerProfile;
    } catch {
      // ignore
    }
    return {
      nama: '',
      no_hp: '',
      kecamatan: 'Semampir',
      kelurahan: 'Ampel',
      alamat: '',
      rt_rw: '',
    };
  });
  const [metodeAmbil, setMetodeAmbil] = useState<'ambil_di_toko' | 'diantar'>('ambil_di_toko');
  const [metodeBayar, setMetodeBayar] = useState<'qris' | 'tunai'>('qris');
  const [catatan, setCatatan] = useState('');

  // Step 3: Pembayaran
  const [createdOrder, setCreatedOrder] = useState<{
    id_pesanan: string;
    total_bayar: number;
    metode_bayar: 'qris' | 'tunai';
  } | null>(
    resumeOrder
      ? {
          id_pesanan: resumeOrder.id_pesanan,
          total_bayar: resumeOrder.total_bayar,
          metode_bayar: resumeOrder.metode_bayar,
        }
      : null
  );
  const [qrisImageUrl, setQrisImageUrl] = useState<string>('');
  const [qrisError, setQrisError] = useState('');
  const [proofPreview, setProofPreview] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const cartDetails = useMemo(() => {
    return cart
      .map((item) => {
        const prod = products.find((p) => p.kode === item.kode);
        return prod ? { ...item, produk: prod } : null;
      })
      .filter((x): x is { kode: string; qty: number; produk: Produk } => x !== null);
  }, [cart, products]);

  const subtotal = useMemo(() => {
    return cartDetails.reduce((sum, item) => sum + item.qty * item.produk.harga_jual, 0);
  }, [cartDetails]);

  const biayaAntar = useMemo(() => {
    if (metodeAmbil !== 'diantar') return 0;
    const minFree = Number(pengaturan.minimal_belanja_antar) || 0;
    const ongkir = Number(pengaturan.biaya_antar) || 0;
    if (appliedVoucher?.ongkir_gratis) return 0;
    return minFree > 0 && subtotal >= minFree ? 0 : ongkir;
  }, [metodeAmbil, pengaturan, subtotal, appliedVoucher]);

  const estimasiTotal = Math.max(0, subtotal - (appliedVoucher?.diskon || 0) + biayaAntar);

  const handleApplyVoucher = async (kodeToUse?: string) => {
    const code = (kodeToUse ?? voucherInput).trim().toUpperCase();
    setVoucherMsg('');
    if (!code) {
      setAppliedVoucher(null);
      return;
    }
    try {
      const res = await callApi<{
        kode: string;
        nama_promo: string;
        tipe: string;
        diskon: number;
        ongkir_gratis: boolean;
      }>('cek_voucher', {
        kode_voucher: code,
        no_hp: profile.no_hp,
        items: cart,
        metode_ambil: metodeAmbil,
      });
      setVoucherInput(code);
      setAppliedVoucher({
        kode: res.kode,
        nama_promo: res.nama_promo,
        diskon: res.ongkir_gratis ? 0 : res.diskon,
        ongkir_gratis: res.ongkir_gratis,
      });
      setVoucherMsg(`Promo "${res.nama_promo}" berhasil dipasang.`);
    } catch (e) {
      setAppliedVoucher(null);
      setVoucherMsg(e instanceof Error ? e.message : 'Voucher tidak dapat dipakai.');
    }
  };

  useEffect(() => {
    if (initialVoucherCode && cart.length > 0 && !appliedVoucher) {
      handleApplyVoucher(initialVoucherCode);
    }
  }, [initialVoucherCode]);

  // Render QRIS dinamis ketika sampai di langkah 3
  useEffect(() => {
    if (step !== 3 || !createdOrder || createdOrder.metode_bayar !== 'qris') return;
    const staticPayload = pengaturan.qris_payload;
    if (!staticPayload) {
      setQrisError('QRIS toko belum diatur oleh pengelola. Silakan pilih bayar tunai atau hubungi WhatsApp toko.');
      return;
    }
    let active = true;
    (async () => {
      try {
        setQrisError('');
        const dynamicPayload = buatQrisDinamis(staticPayload, createdOrder.total_bayar);
        const dataUrl = await renderQrisDataUrl(dynamicPayload, pengaturan.logo_url || undefined, 540);
        if (active) setQrisImageUrl(dataUrl);
      } catch (e) {
        if (active) {
          setQrisError(e instanceof Error ? e.message : 'Gagal membuat QRIS dinamis.');
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [step, createdOrder, pengaturan.qris_payload, pengaturan.logo_url]);

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!profile.nama.trim()) {
      setError('Mohon isi nama lengkap Anda.');
      return;
    }
    if (!isValidIndoPhone(profile.no_hp)) {
      setError('Nomor WhatsApp tidak valid. Gunakan awalan 08 (contoh: 081234567890).');
      return;
    }
    if (pengaturan.batasi_surabaya === 'TRUE' && !SURABAYA_KECAMATAN.includes(profile.kecamatan)) {
      setError('Pilih salah satu dari 31 kecamatan di Kota Surabaya.');
      return;
    }
    if (metodeAmbil === 'diantar' && (!profile.kelurahan.trim() || !profile.alamat.trim())) {
      setError('Mohon isi nama kelurahan dan alamat lengkap untuk pengantaran.');
      return;
    }

    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    setSubmitting(true);
    try {
      const res = await callApi<{
        id_pesanan: string;
        total_bayar: number;
        kode_unik: number;
        status: string;
        metode_bayar: 'qris' | 'tunai';
      }>('buat_pesanan', {
        nama: profile.nama.trim(),
        no_hp: profile.no_hp.trim(),
        kecamatan: profile.kecamatan,
        kelurahan: profile.kelurahan.trim(),
        alamat: profile.alamat.trim(),
        rt_rw: profile.rt_rw.trim(),
        metode_ambil: metodeAmbil,
        metode_bayar: metodeBayar,
        kode_voucher: appliedVoucher?.kode || '',
        catatan,
        items: cart,
      });
      setCreatedOrder({
        id_pesanan: res.id_pesanan,
        total_bayar: res.total_bayar,
        metode_bayar: res.metode_bayar,
      });
      onClearCart();
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat pesanan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadProof = async (file: File) => {
    setError('');
    try {
      const base64 = await fileToCompressedBase64(file, 900, 0.8);
      setProofPreview(base64);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca foto bukti bayar.');
    }
  };

  const handleConfirmPaid = async () => {
    if (!createdOrder) return;
    setSubmitting(true);
    setError('');
    try {
      await callApi('unggah_bukti_bayar', {
        id_pesanan: createdOrder.id_pesanan,
        gambar_base64: proofPreview || undefined,
      });
      onOrderComplete(createdOrder.id_pesanan, profile.no_hp);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim konfirmasi pembayaran.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveQrisImage = () => {
    if (!qrisImageUrl || !createdOrder) return;
    const a = document.createElement('a');
    a.href = qrisImageUrl;
    a.download = `QRIS-${createdOrder.id_pesanan}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Stepper 3 Langkah Maksimal */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
        <div className="grid grid-cols-3 gap-2">
          {[
            { num: 1, title: '1. Keranjang' },
            { num: 2, title: '2. Data Pembeli' },
            { num: 3, title: '3. Bayar' },
          ].map((item) => {
            const active = step === item.num;
            const passed = step > item.num;
            return (
              <div
                key={item.num}
                className={`text-center py-2.5 px-2 rounded-xl font-semibold text-sm sm:text-base transition-colors ${
                  active
                    ? 'bg-teal-700 text-white'
                    : passed
                      ? 'bg-teal-50 text-teal-800 border border-teal-200'
                      : 'bg-slate-50 text-slate-500'
                }`}
              >
                {item.title}
              </div>
            );
          })}
        </div>
      </div>

      {/* LANGKAH 1: KERANJANG & PROMO */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onBackToShop}
              className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-base inline-flex items-center gap-2"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Tambah Barang Lain</span>
            </button>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Keranjang Belanja</h1>
          </div>

          {cartDetails.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
              <ShoppingBag className="w-12 h-12 mx-auto text-slate-300" />
              <p className="text-lg font-semibold text-slate-800">Keranjang belanja masih kosong</p>
              <button
                type="button"
                onClick={onBackToShop}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-base"
              >
                Lihat Produk Toko
              </button>
            </div>
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                {cartDetails.map(({ kode, qty, produk }) => (
                  <div key={kode} className="p-4 sm:p-5 flex items-center gap-4">
                    <img
                      src={resolveProductImage(produk.kode, produk.foto_url, produk.id_kategori, 240)}
                      alt={produk.nama}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="w-20 h-20 rounded-xl object-cover bg-slate-100 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-semibold text-slate-900 truncate">{produk.nama}</h3>
                      <p className="text-base font-bold font-mono-num text-teal-800">
                        {formatRupiah(produk.harga_jual)} / {produk.satuan}
                      </p>
                      <p className="text-sm text-slate-500">Sisa stok: {produk.stok}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(kode, qty - 1)}
                        aria-label={`Kurangi jumlah ${produk.nama}`}
                        className="w-12 h-12 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-800"
                      >
                        {qty <= 1 ? <Trash2 className="w-5 h-5 text-red-600" /> : <Minus className="w-5 h-5" />}
                      </button>
                      <span className="w-9 text-center text-lg font-bold font-mono-num">{qty}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(kode, Math.min(produk.stok, qty + 1))}
                        disabled={qty >= produk.stok}
                        aria-label={`Tambah jumlah ${produk.nama}`}
                        className="w-12 h-12 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 flex items-center justify-center text-slate-800"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Punya Kode Promo? */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <label className="block text-base font-semibold text-slate-900">Punya kode promo?</label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                    placeholder="Masukkan kode promo (bila ada)"
                    className="flex-1 min-h-[48px] px-4 py-3 text-base rounded-xl border border-slate-300 uppercase focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyVoucher()}
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-base whitespace-nowrap"
                  >
                    Pakai
                  </button>
                </div>

                {voucherMsg && (
                  <p className={`text-sm font-medium ${appliedVoucher ? 'text-teal-700' : 'text-red-700'}`}>
                    {voucherMsg}
                  </p>
                )}

                {vouchers.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <p className="text-sm font-medium text-slate-600">Pilih promo yang tersedia (cukup klik):</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {vouchers.map((v) => {
                        const isSelected = appliedVoucher?.kode === v.kode;
                        return (
                          <button
                            key={v.kode}
                            type="button"
                            onClick={() => handleApplyVoucher(v.kode)}
                            className={`text-left p-3.5 rounded-xl border transition-colors min-h-[48px] flex items-start gap-3 ${
                              isSelected
                                ? 'bg-teal-50 border-teal-600 text-teal-950'
                                : 'bg-amber-50/70 border-amber-200 hover:bg-amber-100/70 text-slate-900'
                            }`}
                          >
                            <Tag className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                            <div>
                              <p className="font-bold text-sm font-mono-num">{v.kode}</p>
                              <p className="text-sm text-slate-700 leading-snug">{v.nama_promo}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Ringkasan & Lanjut */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex justify-between text-base text-slate-700">
                  <span>Total Harga Barang</span>
                  <span className="font-bold font-mono-num">{formatRupiah(subtotal)}</span>
                </div>
                {appliedVoucher && appliedVoucher.diskon > 0 && (
                  <div className="flex justify-between text-base text-teal-700 font-medium">
                    <span>Potongan Promo ({appliedVoucher.kode})</span>
                    <span className="font-mono-num">-{formatRupiah(appliedVoucher.diskon)}</span>
                  </div>
                )}
                <div className="border-t border-slate-100 pt-3 flex justify-between items-center">
                  <span className="text-lg font-bold text-slate-900">Perkiraan Total</span>
                  <span className="text-2xl font-bold font-mono-num text-teal-800">{formatRupiah(estimasiTotal)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="w-full min-h-[52px] px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-lg inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Lanjut Isi Data Pembeli</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* LANGKAH 2: DATA PEMBELI (SATU LAYAR) */}
      {step === 2 && (
        <form onSubmit={handleSubmitOrder} className="space-y-5">
          <button
            type="button"
            onClick={() => setStep(1)}
            className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-base inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Kembali ke Keranjang</span>
          </button>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Data Pembeli &amp; Pengambilan</h1>
              <p className="text-base text-slate-600 mt-1">
                Data Anda disimpan di perangkat ini agar pembelian berikutnya lebih cepat.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-base font-semibold text-slate-800 mb-1.5">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={profile.nama}
                  onChange={(e) => setProfile({ ...profile, nama: e.target.value })}
                  placeholder="Contoh: Ibu Siti Aminah"
                  className="w-full min-h-[48px] px-4 py-3 text-base rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-base font-semibold text-slate-800 mb-1.5">No. WhatsApp *</label>
                <input
                  type="tel"
                  required
                  value={profile.no_hp}
                  onChange={(e) => setProfile({ ...profile, no_hp: e.target.value })}
                  placeholder="Contoh: 081234567890"
                  className="w-full min-h-[48px] px-4 py-3 text-base rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            {/* Pilihan Ambil di Toko / Diantar */}
            <div>
              <label className="block text-base font-semibold text-slate-800 mb-2">Cara Pengambilan *</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setMetodeAmbil('ambil_di_toko')}
                  className={`min-h-[56px] p-4 rounded-xl border text-left flex items-center gap-3 transition-colors ${
                    metodeAmbil === 'ambil_di_toko'
                      ? 'bg-teal-50 border-teal-700 text-teal-950'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <Store className="w-6 h-6 shrink-0 text-teal-700" />
                  <div>
                    <p className="font-bold text-base">Ambil di Toko</p>
                    <p className="text-sm text-slate-600">Gratis tanpa ongkos kirim</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMetodeAmbil('diantar')}
                  className={`min-h-[56px] p-4 rounded-xl border text-left flex items-center gap-3 transition-colors ${
                    metodeAmbil === 'diantar'
                      ? 'bg-teal-50 border-teal-700 text-teal-950'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <Truck className="w-6 h-6 shrink-0 text-teal-700" />
                  <div>
                    <p className="font-bold text-base">Diantar ke Rumah</p>
                    <p className="text-sm text-slate-600">
                      Ongkir {formatRupiah(Number(pengaturan.biaya_antar) || 0)}
                      {Number(pengaturan.minimal_belanja_antar) > 0
                        ? ` (Gratis min. ${formatRupiah(pengaturan.minimal_belanja_antar)})`
                        : ''}
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Alamat & 31 Kecamatan Surabaya */}
            <div className="space-y-4 border-t border-slate-100 pt-4">
              <div className="flex items-center gap-2 text-slate-800 font-semibold">
                <MapPin className="w-5 h-5 text-teal-700" />
                <span>Wilayah Kota Surabaya</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-base font-semibold text-slate-800 mb-1.5">
                    Kecamatan (Surabaya) *
                  </label>
                  <select
                    value={profile.kecamatan}
                    onChange={(e) => setProfile({ ...profile, kecamatan: e.target.value })}
                    className="w-full min-h-[48px] px-4 py-3 text-base rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {SURABAYA_KECAMATAN.map((kec) => (
                      <option key={kec} value={kec}>
                        {kec}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-base font-semibold text-slate-800 mb-1.5">
                    Kelurahan {metodeAmbil === 'diantar' ? '*' : '(Opsional)'}
                  </label>
                  <input
                    type="text"
                    required={metodeAmbil === 'diantar'}
                    value={profile.kelurahan}
                    onChange={(e) => setProfile({ ...profile, kelurahan: e.target.value })}
                    placeholder="Contoh: Ampel"
                    className="w-full min-h-[48px] px-4 py-3 text-base rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-base font-semibold text-slate-800 mb-1.5">
                    Alamat Jalan / Gang / No. Rumah {metodeAmbil === 'diantar' ? '*' : '(Opsional)'}
                  </label>
                  <input
                    type="text"
                    required={metodeAmbil === 'diantar'}
                    value={profile.alamat}
                    onChange={(e) => setProfile({ ...profile, alamat: e.target.value })}
                    placeholder="Contoh: Jl. Ampel Suci No. 12"
                    className="w-full min-h-[48px] px-4 py-3 text-base rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-base font-semibold text-slate-800 mb-1.5">RT / RW</label>
                  <input
                    type="text"
                    value={profile.rt_rw}
                    onChange={(e) => setProfile({ ...profile, rt_rw: e.target.value })}
                    placeholder="Contoh: 03 / 02"
                    className="w-full min-h-[48px] px-4 py-3 text-base rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>
            </div>

            {/* Metode Pembayaran */}
            <div className="border-t border-slate-100 pt-4">
              <label className="block text-base font-semibold text-slate-800 mb-2">Cara Pembayaran *</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setMetodeBayar('qris')}
                  className={`min-h-[56px] p-4 rounded-xl border text-left flex items-center gap-3 transition-colors ${
                    metodeBayar === 'qris'
                      ? 'bg-teal-50 border-teal-700 text-teal-950'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <QrCode className="w-6 h-6 shrink-0 text-teal-700" />
                  <div>
                    <p className="font-bold text-base">Bayar Pakai QRIS</p>
                    <p className="text-sm text-slate-600">Scan lewat m-Banking, GoPay, OVO, Dana, ShopeePay</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMetodeBayar('tunai')}
                  className={`min-h-[56px] p-4 rounded-xl border text-left flex items-center gap-3 transition-colors ${
                    metodeBayar === 'tunai'
                      ? 'bg-teal-50 border-teal-700 text-teal-950'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <Banknote className="w-6 h-6 shrink-0 text-teal-700" />
                  <div>
                    <p className="font-bold text-base">Bayar Tunai di Toko</p>
                    <p className="text-sm text-slate-600">Bayar langsung ke petugas saat mengambil</p>
                  </div>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-base font-semibold text-slate-800 mb-1.5">Catatan Tambahan (Opsional)</label>
              <input
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Contoh: Diambil jam 3 sore"
                className="w-full min-h-[48px] px-4 py-3 text-base rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            {error && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-base">
                {error}
              </div>
            )}

            <div className="border-t border-slate-100 pt-4 space-y-3">
              <div className="flex justify-between text-base text-slate-700">
                <span>Subtotal Barang</span>
                <span className="font-mono-num">{formatRupiah(subtotal)}</span>
              </div>
              {appliedVoucher && appliedVoucher.diskon > 0 && (
                <div className="flex justify-between text-base text-teal-700">
                  <span>Diskon Promo ({appliedVoucher.kode})</span>
                  <span className="font-mono-num">-{formatRupiah(appliedVoucher.diskon)}</span>
                </div>
              )}
              {metodeAmbil === 'diantar' && (
                <div className="flex justify-between text-base text-slate-700">
                  <span>Biaya Antar</span>
                  <span className="font-mono-num">
                    {biayaAntar === 0 ? 'Gratis' : formatRupiah(biayaAntar)}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center text-lg font-bold text-slate-900 pt-1">
                <span>Total Bayar</span>
                <span className="text-2xl font-mono-num text-teal-800">{formatRupiah(estimasiTotal)}</span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-bold text-lg inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>{submitting ? 'Memproses Pesanan...' : 'Buat Pesanan & Bayar'}</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </form>
      )}

      {/* LANGKAH 3: BAYAR (QRIS DINAMIS / TUNAI) */}
      {step === 3 && createdOrder && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-6">
            <div className="text-center space-y-2 border-b border-slate-100 pb-5">
              <p className="text-base text-slate-600">
                Nomor Pesanan: <span className="font-bold font-mono-num text-slate-900">{createdOrder.id_pesanan}</span>
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                {createdOrder.metode_bayar === 'qris' ? 'Silakan Scan QRIS untuk Membayar' : 'Bayar Tunai di Toko'}
              </h1>
              <div className="pt-2">
                <p className="text-sm text-slate-500">Nominal yang harus dibayar</p>
                <p className="text-3xl sm:text-4xl font-extrabold font-mono-num text-teal-800 mt-1">
                  {formatRupiah(createdOrder.total_bayar)}
                </p>
              </div>
            </div>

            {createdOrder.metode_bayar === 'qris' ? (
              <>
                {/* Kartu QRIS Dinamis */}
                <div className="flex flex-col items-center space-y-4">
                  {pengaturan.logo_url && (
                    <img
                      src={normalizeImageUrl(pengaturan.logo_url)}
                      alt={pengaturan.nama_toko}
                      referrerPolicy="no-referrer"
                      className="h-12 object-contain"
                    />
                  )}
                  <p className="text-base font-bold text-slate-900">
                    {pengaturan.qris_nama_merchant || pengaturan.nama_toko}
                  </p>

                  {qrisError ? (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-base text-center max-w-md">
                      {qrisError}
                    </div>
                  ) : qrisImageUrl ? (
                    <div className="p-4 bg-white border-2 border-slate-200 rounded-2xl">
                      <img
                        src={qrisImageUrl}
                        alt={`QRIS Pembayaran ${createdOrder.id_pesanan}`}
                        className="w-64 h-64 sm:w-72 sm:h-72 object-contain"
                      />
                    </div>
                  ) : (
                    <div className="w-64 h-64 bg-slate-100 animate-pulse rounded-2xl" />
                  )}

                  {qrisImageUrl && (
                    <button
                      type="button"
                      onClick={handleSaveQrisImage}
                      className="min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 font-semibold text-base inline-flex items-center gap-2"
                    >
                      <Download className="w-5 h-5 text-teal-700" />
                      <span>Simpan Gambar QRIS</span>
                    </button>
                  )}
                </div>

                {/* Petunjuk 3 Langkah Bergambar */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <div className="flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2 p-2">
                    <div className="w-11 h-11 rounded-xl bg-teal-700 text-white font-bold flex items-center justify-center shrink-0">
                      1
                    </div>
                    <p className="text-base font-medium text-slate-800">
                      Buka aplikasi bank (BCA, Mandiri, BRI, dll) atau e-wallet (GoPay, OVO, Dana)
                    </p>
                  </div>
                  <div className="flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2 p-2">
                    <div className="w-11 h-11 rounded-xl bg-teal-700 text-white font-bold flex items-center justify-center shrink-0">
                      2
                    </div>
                    <p className="text-base font-medium text-slate-800">
                      Pilih menu Scan QRIS lalu arahkan ke gambar QR di atas (nominal sudah terisi otomatis)
                    </p>
                  </div>
                  <div className="flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2 p-2">
                    <div className="w-11 h-11 rounded-xl bg-teal-700 text-white font-bold flex items-center justify-center shrink-0">
                      3
                    </div>
                    <p className="text-base font-medium text-slate-800">
                      Selesaikan pembayaran, lalu tekan tombol "Saya Sudah Bayar" di bawah ini
                    </p>
                  </div>
                </div>

                {/* Upload Bukti Bayar Opsional */}
                <div className="border border-slate-200 rounded-2xl p-4 space-y-3">
                  <label className="block text-base font-semibold text-slate-900">
                    Unggah Foto Bukti Bayar (Opsional, agar lebih cepat dicek petugas)
                  </label>
                  <label className="min-h-[48px] px-4 py-3 rounded-xl border border-dashed border-slate-400 bg-slate-50 hover:bg-slate-100 cursor-pointer flex items-center justify-center gap-2 text-base font-semibold text-slate-800">
                    <Camera className="w-5 h-5 text-teal-700" />
                    <span>{proofPreview ? 'Ganti Foto Bukti Bayar' : 'Pilih / Foto Bukti Pembayaran'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadProof(f);
                      }}
                    />
                  </label>
                  {proofPreview && (
                    <img
                      src={proofPreview}
                      alt="Pratinjau bukti bayar"
                      className="max-h-56 mx-auto rounded-xl border border-slate-200 object-contain"
                    />
                  )}
                </div>

                {error && (
                  <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-base">
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmPaid}
                  className="w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-lg inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <CheckCircle2 className="w-6 h-6" />
                  <span>{submitting ? 'Mengirim Konfirmasi...' : 'Saya Sudah Bayar'}</span>
                </button>
              </>
            ) : (
              <div className="space-y-5 text-center">
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="text-base font-semibold text-slate-900">Lokasi Pengambilan &amp; Pembayaran</p>
                  <p className="text-base text-slate-700">{pengaturan.alamat_toko}</p>
                  <p className="text-sm text-slate-600">
                    Jam buka: {pengaturan.jam_buka} – {pengaturan.jam_tutup} WIB
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOrderComplete(createdOrder.id_pesanan, profile.no_hp)}
                  className="w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-lg inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <CheckCircle2 className="w-6 h-6" />
                  <span>Lihat Status Pesanan Saya</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
