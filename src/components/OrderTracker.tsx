import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MessageCircle,
  PackageCheck,
  Search,
  ShoppingBag,
  Truck,
  XCircle,
} from 'lucide-react';
import { callApi } from '../api/client';
import { PengaturanMap, Pesanan, PesananDetail, StatusPesanan } from '../types';
import { formatRupiah, formatTanggal, getWhatsAppUrl } from '../utils/format';

interface OrderBundle {
  pesanan: Pesanan;
  detail: PesananDetail[];
}

interface OrderTrackerProps {
  mode: 'lacak' | 'pesanan_saya';
  initialOrderId?: string;
  initialPhone?: string;
  pengaturan: PengaturanMap;
  onBack: () => void;
  onPayNow?: (order: Pesanan) => void;
}

const STEPS_AMBIL: Array<{ status: StatusPesanan[]; label: string }> = [
  { status: ['Menunggu Pembayaran', 'Menunggu Verifikasi'], label: 'Menunggu Pembayaran' },
  { status: ['Dibayar'], label: 'Pembayaran Diterima' },
  { status: ['Diproses'], label: 'Sedang Disiapkan' },
  { status: ['Siap Diambil'], label: 'Siap Diambil' },
  { status: ['Selesai'], label: 'Selesai' },
];

const STEPS_ANTAR: Array<{ status: StatusPesanan[]; label: string }> = [
  { status: ['Menunggu Pembayaran', 'Menunggu Verifikasi'], label: 'Menunggu Pembayaran' },
  { status: ['Dibayar'], label: 'Pembayaran Diterima' },
  { status: ['Diproses'], label: 'Sedang Disiapkan' },
  { status: ['Sedang Diantar'], label: 'Sedang Diantar' },
  { status: ['Selesai'], label: 'Selesai' },
];

function getStepIndex(status: StatusPesanan, metodeAmbil: string): number {
  const list = metodeAmbil === 'diantar' ? STEPS_ANTAR : STEPS_AMBIL;
  const idx = list.findIndex((s) => s.status.includes(status));
  return idx;
}

export const OrderTracker: React.FC<OrderTrackerProps> = ({
  mode,
  initialOrderId = '',
  initialPhone = '',
  pengaturan,
  onBack,
  onPayNow,
}) => {
  const [queryOrder, setQueryOrder] = useState(initialOrderId);
  const [queryPhone, setQueryPhone] = useState(initialPhone);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [singleOrder, setSingleOrder] = useState<OrderBundle | null>(null);
  const [myOrders, setMyOrders] = useState<OrderBundle[]>([]);

  const searchByOrderId = async (id: string) => {
    if (!id.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await callApi<OrderBundle>('lacak_pesanan', { id_pesanan: id.trim() });
      setSingleOrder(res);
    } catch (e) {
      setSingleOrder(null);
      setError(e instanceof Error ? e.message : 'Pesanan tidak ditemukan.');
    } finally {
      setLoading(false);
    }
  };

  const searchByPhone = async (phone: string) => {
    if (!phone.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await callApi<OrderBundle[]>('pesanan_saya', { no_hp: phone.trim() });
      setMyOrders(res);
    } catch (e) {
      setMyOrders([]);
      setError(e instanceof Error ? e.message : 'Gagal memuat riwayat pesanan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mode === 'lacak' && initialOrderId) {
      searchByOrderId(initialOrderId);
    } else if (mode === 'pesanan_saya' && initialPhone) {
      searchByPhone(initialPhone);
    }
  }, [mode, initialOrderId, initialPhone]);

  const renderOrderCard = (bundle: OrderBundle) => {
    const { pesanan, detail } = bundle;
    const isCancelled = pesanan.status === 'Dibatalkan' || pesanan.status === 'Kadaluarsa';
    const steps = pesanan.metode_ambil === 'diantar' ? STEPS_ANTAR : STEPS_AMBIL;
    const currentStep = getStepIndex(pesanan.status, pesanan.metode_ambil);
    const waText = `Halo ${pengaturan.nama_toko}, saya ingin menanyakan pesanan nomor *${pesanan.id_pesanan}* atas nama ${pesanan.nama} (Total ${formatRupiah(pesanan.total_bayar)}).`;

    return (
      <div
        key={pesanan.id_pesanan}
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-sm text-slate-500">Nomor Pesanan</p>
            <h3 className="text-xl font-bold font-mono-num text-slate-900">{pesanan.id_pesanan}</h3>
            <p className="text-sm text-slate-600 mt-1">
              {formatTanggal(pesanan.tanggal)} · {pesanan.metode_ambil === 'diantar' ? 'Diantar ke Alamat' : 'Ambil di Toko'}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-slate-500">Total Bayar</p>
            <p className="text-2xl font-bold font-mono-num text-teal-800">{formatRupiah(pesanan.total_bayar)}</p>
            <p className="text-sm font-semibold text-slate-700 mt-1">{pesanan.status}</p>
          </div>
        </div>

        {/* Langkah Visual Status Pesanan */}
        {isCancelled ? (
          <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900">
            <XCircle className="w-6 h-6 shrink-0 text-red-600" />
            <div>
              <p className="font-semibold text-base">Pesanan {pesanan.status}</p>
              <p className="text-sm text-red-700">
                {pesanan.status === 'Kadaluarsa'
                  ? 'Batas waktu pembayaran (2 jam) telah lewat. Stok dikembalikan ke toko.'
                  : 'Pesanan dibatalkan dan stok dikembalikan.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm font-semibold text-slate-700">Perkembangan Pesanan</p>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {steps.map((step, idx) => {
                const done = idx <= currentStep;
                const active = idx === currentStep;
                return (
                  <div
                    key={step.label}
                    className={`flex sm:flex-col items-center sm:items-start gap-3 sm:gap-2 p-3 rounded-xl border ${
                      active
                        ? 'bg-teal-50 border-teal-600 text-teal-900'
                        : done
                          ? 'bg-slate-50 border-slate-300 text-slate-800'
                          : 'bg-white border-slate-200 text-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {done ? (
                        <CheckCircle2 className={`w-5 h-5 ${active ? 'text-teal-700' : 'text-teal-600'}`} />
                      ) : (
                        <Clock className="w-5 h-5 text-slate-300" />
                      )}
                      <span className="text-xs font-mono-num font-bold">0{idx + 1}</span>
                    </div>
                    <span className="text-sm font-semibold leading-snug">{step.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Daftar Barang */}
        <div className="space-y-2 border-t border-slate-100 pt-4">
          <p className="text-sm font-semibold text-slate-700">Rincian Belanja</p>
          <div className="divide-y divide-slate-100">
            {detail.map((d, idx) => (
              <div key={`${d.kode}-${idx}`} className="py-2.5 flex items-center justify-between gap-4 text-base">
                <div>
                  <p className="font-medium text-slate-900">{d.nama}</p>
                  <p className="text-sm text-slate-500">
                    {d.qty} x {formatRupiah(d.harga_jual)}
                  </p>
                </div>
                <p className="font-semibold font-mono-num text-slate-900">{formatRupiah(d.subtotal)}</p>
              </div>
            ))}
          </div>
          {pesanan.diskon > 0 && (
            <div className="flex justify-between text-sm text-teal-700 pt-1">
              <span>Potongan Promo ({pesanan.kode_voucher})</span>
              <span className="font-mono-num">-{formatRupiah(pesanan.diskon)}</span>
            </div>
          )}
          {pesanan.biaya_antar > 0 && (
            <div className="flex justify-between text-sm text-slate-600">
              <span>Biaya Antar</span>
              <span className="font-mono-num">{formatRupiah(pesanan.biaya_antar)}</span>
            </div>
          )}
        </div>

        {/* Tombol Aksi Ramah Warga */}
        <div className="flex flex-wrap gap-3 pt-2">
          {pesanan.status === 'Menunggu Pembayaran' && pesanan.metode_bayar === 'qris' && onPayNow && (
            <button
              type="button"
              onClick={() => onPayNow(pesanan)}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-base inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <PackageCheck className="w-5 h-5" />
              <span>Lihat QRIS &amp; Upload Bukti</span>
            </button>
          )}
          <a
            href={getWhatsAppUrl(pengaturan.no_wa_toko, waText)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 font-semibold text-base inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-5 h-5 text-emerald-700" />
            <span>Hubungi Toko via WhatsApp</span>
          </a>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-base inline-flex items-center gap-2 transition-colors"
      >
        <ArrowLeft className="w-5 h-5" />
        <span>Kembali Belanja</span>
      </button>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          {mode === 'lacak' ? (
            <Truck className="w-7 h-7 text-teal-700 shrink-0" />
          ) : (
            <ShoppingBag className="w-7 h-7 text-teal-700 shrink-0" />
          )}
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {mode === 'lacak' ? 'Lacak Status Pesanan' : 'Riwayat Pesanan Saya'}
            </h1>
            <p className="text-base text-slate-600">
              {mode === 'lacak'
                ? 'Masukkan nomor pesanan Anda (contoh: AMP-261214-A1B2C3).'
                : 'Cukup masukkan nomor WhatsApp Anda tanpa perlu kata sandi.'}
            </p>
          </div>
        </div>

        {mode === 'lacak' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              searchByOrderId(queryOrder);
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              value={queryOrder}
              onChange={(e) => setQueryOrder(e.target.value)}
              placeholder="Contoh: AMP-261214-A1B2C3"
              className="flex-1 min-h-[48px] px-4 py-3 text-base rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="submit"
              disabled={loading}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Search className="w-5 h-5" />
              <span>{loading ? 'Mencari...' : 'Cari Pesanan'}</span>
            </button>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              searchByPhone(queryPhone);
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <input
              type="tel"
              value={queryPhone}
              onChange={(e) => setQueryPhone(e.target.value)}
              placeholder="Contoh: 081234567890"
              className="flex-1 min-h-[48px] px-4 py-3 text-base rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="submit"
              disabled={loading}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Search className="w-5 h-5" />
              <span>{loading ? 'Memuat...' : 'Lihat Pesanan Saya'}</span>
            </button>
          </form>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-base">
            {error}
          </div>
        )}
      </div>

      {mode === 'lacak' && singleOrder && renderOrderCard(singleOrder)}

      {mode === 'pesanan_saya' && !loading && myOrders.length === 0 && queryPhone && !error && (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
          <p className="text-lg font-semibold text-slate-800">Belum ada pesanan untuk nomor ini</p>
          <p className="text-base text-slate-600">Pastikan nomor WhatsApp sama dengan saat Anda memesan.</p>
        </div>
      )}

      {mode === 'pesanan_saya' && myOrders.length > 0 && (
        <div className="space-y-4">{myOrders.map((bundle) => renderOrderCard(bundle))}</div>
      )}
    </div>
  );
};
