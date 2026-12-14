import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Calculator,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  HandCoins,
  Minus,
  PackagePlus,
  Plus,
  Printer,
  QrCode,
  Trash2,
  XCircle,
} from 'lucide-react';
import { callApi } from '../../api/client';
import { DRIVE_FOLDER_URL, DriveImagePicker } from './DriveImagePicker';
import {
  AdminDataResponse,
  Inventaris,
  Mitra,
  Pesanan,
  Produk,
  SessionUser,
  StatusPesanan,
} from '../../types';
import {
  downloadExcelCsv,
  fileToCompressedBase64,
  formatRupiah,
  formatTanggal,
  formatTanggalPendek,
} from '../../utils/format';
import { getFallbackProductImage, normalizeImageUrl, resolveProductImage } from '../../utils/productImages';
import { SURABAYA_KECAMATAN } from '../../utils/surabaya';

interface SectionProps {
  data: AdminDataResponse;
  session: SessionUser;
  onRefresh: () => Promise<void>;
  onNavigate: (menuId: string) => void;
}

/* ============================================================================
 * 1. DASHBOARD OPERATOR
 * ============================================================================ */
export const OperatorDashboard: React.FC<SectionProps> = ({ data, onNavigate }) => {
  const todayStr = new Date().toISOString().slice(0, 10);

  const pendingOrders = data.pesanan.filter(
    (p) => p.status === 'Menunggu Pembayaran' || p.status === 'Menunggu Verifikasi'
  );

  const paidStatuses = new Set(['Dibayar', 'Diproses', 'Siap Diambil', 'Sedang Diantar', 'Selesai']);
  const todayPaidIds = new Set(
    data.pesanan
      .filter((p) => paidStatuses.has(p.status) && p.tanggal.slice(0, 10) === todayStr)
      .map((p) => p.id_pesanan)
  );

  const omzetHariIni = data.pesanan
    .filter((p) => todayPaidIds.has(p.id_pesanan))
    .reduce((s, p) => s + Number(p.subtotal || 0), 0);

  const jasaHariIni = data.pesanan_detail
    .filter((d) => todayPaidIds.has(d.id_pesanan))
    .reduce((s, d) => s + Number(d.jasa_pkk_total || 0), 0);

  const lowStockProducts = data.produk.filter(
    (p) => p.tampil === 'TRUE' && Number(p.stok) <= Number(p.stok_minimum ?? 2)
  );

  const saldoKas = data.kas.length > 0 ? Number(data.kas[data.kas.length - 1].saldo) : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('op_pesanan')}
          className="text-left bg-white border border-slate-200 hover:border-teal-500 rounded-2xl p-5 transition-colors"
        >
          <p className="text-sm font-medium text-slate-600">Pesanan Perlu Verifikasi</p>
          <p className="text-3xl font-bold font-mono-num text-amber-700 mt-1">{pendingOrders.length}</p>
          <p className="text-xs text-slate-500 mt-2">Klik untuk cek bukti bayar →</p>
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-sm font-medium text-slate-600">Omzet Hari Ini</p>
          <p className="text-2xl font-bold font-mono-num text-slate-900 mt-1">{formatRupiah(omzetHariIni)}</p>
          <p className="text-xs text-slate-500 mt-2">{todayPaidIds.size} pesanan terbayar hari ini</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-sm font-medium text-slate-600">Jasa PKK Hari Ini</p>
          <p className="text-2xl font-bold font-mono-num text-teal-700 mt-1">{formatRupiah(jasaHariIni)}</p>
          <p className="text-xs text-slate-500 mt-2">Saldo Kas saat ini: {formatRupiah(saldoKas)}</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('op_stok')}
          className="text-left bg-white border border-slate-200 hover:border-amber-500 rounded-2xl p-5 transition-colors"
        >
          <p className="text-sm font-medium text-slate-600">Peringatan Stok Menipis</p>
          <p className="text-3xl font-bold font-mono-num text-red-700 mt-1">{lowStockProducts.length}</p>
          <p className="text-xs text-slate-500 mt-2">Stok &le; batas minimum</p>
        </button>
      </div>

      {/* Daftar Stok Menipis */}
      {lowStockProducts.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-800">
            <AlertTriangle className="w-5 h-5" />
            <h2 className="text-lg font-bold">Barang Perlu Restok dari Mitra</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 pr-4">Kode</th>
                  <th className="py-2.5 pr-4">Nama Produk</th>
                  <th className="py-2.5 pr-4 text-right">Sisa Stok</th>
                  <th className="py-2.5 text-right">Batas Min.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lowStockProducts.map((p) => (
                  <tr key={p.kode}>
                    <td className="py-2.5 pr-4 font-mono-num font-semibold">{p.kode}</td>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{p.nama}</td>
                    <td className="py-2.5 pr-4 text-right font-mono-num font-bold text-red-700">{p.stok}</td>
                    <td className="py-2.5 text-right font-mono-num text-slate-600">{p.stok_minimum ?? 2}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 2. KELOLA PESANAN + VERIFIKASI BAYAR + CETAK NOTA
 * ============================================================================ */
export const OperatorOrders: React.FC<SectionProps> = ({ data, session, onRefresh }) => {
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [previewProof, setPreviewProof] = useState<string | null>(null);
  const [printOrder, setPrintOrder] = useState<Pesanan | null>(null);
  const [busyId, setBusyId] = useState('');
  const [msg, setMsg] = useState('');

  const filtered = useMemo(() => {
    return [...data.pesanan]
      .filter((p) => (filterStatus === 'ALL' ? true : p.status === filterStatus))
      .sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime());
  }, [data.pesanan, filterStatus]);

  const runOrderAction = async (action: string, idPesanan: string, extra: Record<string, unknown> = {}) => {
    setBusyId(idPesanan);
    setMsg('');
    try {
      await callApi(action, { id_pesanan: idPesanan, ...extra }, session.token);
      await onRefresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Gagal memperbarui pesanan.');
    } finally {
      setBusyId('');
    }
  };

  const handlePrintNota = (order: Pesanan) => {
    setPrintOrder(order);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const statusTabs = [
    'ALL',
    'Menunggu Verifikasi',
    'Menunggu Pembayaran',
    'Dibayar',
    'Diproses',
    'Siap Diambil',
    'Sedang Diantar',
    'Selesai',
    'Dibatalkan',
  ];

  return (
    <div className="space-y-5">
      {/* Nota Cetak */}
      {printOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="text-center border-b border-slate-200 pb-3">
              <h3 className="font-bold text-lg">{data.pengaturan.nama_toko}</h3>
              <p className="text-xs text-slate-600">{data.pengaturan.alamat_toko}</p>
              <p className="text-xs text-slate-600">WA: {data.pengaturan.no_wa_toko}</p>
            </div>
            <div className="text-xs space-y-1">
              <div className="flex justify-between">
                <span>No. Pesanan</span>
                <span className="font-mono-num font-bold">{printOrder.id_pesanan}</span>
              </div>
              <div className="flex justify-between">
                <span>Tanggal</span>
                <span>{formatTanggal(printOrder.tanggal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Pembeli</span>
                <span>{printOrder.nama} ({printOrder.no_hp})</span>
              </div>
            </div>
            <div className="border-y border-dashed border-slate-300 py-2 space-y-1.5 text-xs">
              {data.pesanan_detail
                .filter((d) => d.id_pesanan === printOrder.id_pesanan)
                .map((d, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>
                      {d.nama} ({d.qty} x {formatRupiah(d.harga_jual)})
                    </span>
                    <span className="font-mono-num font-semibold">{formatRupiah(d.subtotal)}</span>
                  </div>
                ))}
            </div>
            <div className="text-sm space-y-1">
              {printOrder.diskon > 0 && (
                <div className="flex justify-between text-xs">
                  <span>Diskon ({printOrder.kode_voucher})</span>
                  <span className="font-mono-num">-{formatRupiah(printOrder.diskon)}</span>
                </div>
              )}
              {printOrder.biaya_antar > 0 && (
                <div className="flex justify-between text-xs">
                  <span>Biaya Antar</span>
                  <span className="font-mono-num">{formatRupiah(printOrder.biaya_antar)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-base pt-1">
                <span>Total Bayar</span>
                <span className="font-mono-num">{formatRupiah(printOrder.total_bayar)}</span>
              </div>
            </div>
            <p className="text-center text-xs text-slate-500 pt-2">
              Terima kasih telah berbelanja produk UMKM warga Kelurahan Ampel.
            </p>
            <div className="flex gap-2 no-print pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 min-h-[42px] rounded-xl bg-teal-700 text-white font-semibold text-sm"
              >
                Cetak Nota
              </button>
              <button
                type="button"
                onClick={() => setPrintOrder(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-sm font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Preview Bukti Bayar */}
      {previewProof && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setPreviewProof(null)}
        >
          <div className="bg-white rounded-2xl p-4 max-w-lg w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-900">Bukti Pembayaran Pelanggan</h3>
              <button
                type="button"
                onClick={() => setPreviewProof(null)}
                className="px-3 py-1 rounded-lg border border-slate-200 text-sm font-semibold"
              >
                Tutup
              </button>
            </div>
            <img src={normalizeImageUrl(previewProof)} alt="Bukti Bayar" referrerPolicy="no-referrer" className="w-full max-h-[70vh] object-contain rounded-xl bg-slate-100" />
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {statusTabs.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilterStatus(st)}
            className={`px-3.5 py-2 rounded-xl text-sm font-semibold whitespace-nowrap ${
              filterStatus === st
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {st === 'ALL' ? 'Semua Pesanan' : st}
          </button>
        ))}
      </div>

      {msg && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">{msg}</div>}

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-600">
          Belum ada pesanan pada kategori ini.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const items = data.pesanan_detail.filter((d) => d.id_pesanan === order.id_pesanan);
            const canVerify = order.status === 'Menunggu Pembayaran' || order.status === 'Menunggu Verifikasi';
            const canCancel = order.status !== 'Selesai' && order.status !== 'Dibatalkan' && order.status !== 'Kadaluarsa';

            return (
              <div key={order.id_pesanan} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap justify-between items-start gap-4 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                      <span className="font-mono-num font-bold text-slate-900">{order.id_pesanan}</span>
                      <span>·</span>
                      <span>{formatTanggal(order.tanggal)}</span>
                      <span>·</span>
                      <span className="uppercase">{order.metode_bayar}</span>
                    </div>
                    <p className="text-base font-bold text-slate-900 mt-1">
                      {order.nama} ({order.no_hp})
                    </p>
                    <p className="text-sm text-slate-600">
                      {order.metode_ambil === 'diantar' ? `Diantar: ${order.alamat}` : 'Ambil di Toko'}
                    </p>
                    {order.catatan && <p className="text-xs text-slate-500 mt-1">Catatan: {order.catatan}</p>}
                  </div>

                  <div className="text-right">
                    <p className="text-xl font-bold font-mono-num text-teal-800">{formatRupiah(order.total_bayar)}</p>
                    <p className="text-sm font-semibold text-slate-800 mt-0.5">{order.status}</p>
                    {order.diverifikasi_oleh && (
                      <p className="text-xs text-slate-500">Verifikasi: {order.diverifikasi_oleh}</p>
                    )}
                  </div>
                </div>

                <div className="text-sm space-y-1">
                  {items.map((it, i) => (
                    <div key={i} className="flex justify-between text-slate-700">
                      <span>
                        {it.nama} × {it.qty}
                      </span>
                      <span className="font-mono-num">{formatRupiah(it.subtotal)}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {order.bukti_bayar_url && (
                    <button
                      type="button"
                      onClick={() => setPreviewProof(order.bukti_bayar_url)}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Lihat Bukti Bayar</span>
                    </button>
                  )}

                  {canVerify && (
                    <button
                      type="button"
                      disabled={busyId === order.id_pesanan}
                      onClick={() => runOrderAction('verifikasi_bayar', order.id_pesanan)}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Verifikasi Bayar</span>
                    </button>
                  )}

                  {!canVerify && canCancel && (
                    <select
                      aria-label="Ubah status pesanan"
                      value={order.status}
                      disabled={busyId === order.id_pesanan}
                      onChange={(e) => runOrderAction('ubah_status_pesanan', order.id_pesanan, { status: e.target.value as StatusPesanan })}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                    >
                      <option value="Dibayar">Dibayar</option>
                      <option value="Diproses">Diproses</option>
                      <option value="Siap Diambil">Siap Diambil</option>
                      <option value="Sedang Diantar">Sedang Diantar</option>
                      <option value="Selesai">Selesai</option>
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => handlePrintNota(order)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Cetak Nota</span>
                  </button>

                  {canCancel && (
                    <button
                      type="button"
                      disabled={busyId === order.id_pesanan}
                      onClick={() => runOrderAction('batalkan_pesanan', order.id_pesanan)}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-sm font-semibold inline-flex items-center gap-1.5 ml-auto"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Batalkan</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 3. KASIR DI TOKO (POS SEDERHANA)
 * ============================================================================ */
export const OperatorPos: React.FC<SectionProps> = ({ data, session, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [posCart, setPosCart] = useState<Array<{ kode: string; qty: number }>>([]);
  const [namaPembeli, setNamaPembeli] = useState('Pembeli Langsung (Toko)');
  const [metodeBayar, setMetodeBayar] = useState<'tunai' | 'qris'>('tunai');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const availableProducts = data.produk.filter(
    (p) => p.tampil === 'TRUE' && p.stok > 0 && p.nama.toLowerCase().includes(search.toLowerCase())
  );

  const addItem = (prod: Produk) => {
    setPosCart((prev) => {
      const existing = prev.find((x) => x.kode === prod.kode);
      if (existing) {
        if (existing.qty >= prod.stok) return prev;
        return prev.map((x) => (x.kode === prod.kode ? { ...x, qty: x.qty + 1 } : x));
      }
      return [...prev, { kode: prod.kode, qty: 1 }];
    });
  };

  const updateQty = (kode: string, qty: number) => {
    if (qty <= 0) {
      setPosCart((prev) => prev.filter((x) => x.kode !== kode));
    } else {
      setPosCart((prev) => prev.map((x) => (x.kode === kode ? { ...x, qty } : x)));
    }
  };

  const total = posCart.reduce((s, it) => {
    const p = data.produk.find((x) => x.kode === it.kode);
    return s + (p ? p.harga_jual * it.qty : 0);
  }, 0);

  const handleCheckoutPos = async () => {
    if (!posCart.length) return;
    setBusy(true);
    setMsg('');
    try {
      const res = await callApi<{ id_pesanan: string; total_bayar: number }>(
        'pos_kasir',
        { nama: namaPembeli, metode_bayar: metodeBayar, items: posCart },
        session.token
      );
      setPosCart([]);
      setMsg(`Transaksi ${res.id_pesanan} selesai (${formatRupiah(res.total_bayar)}). Stok & Kas otomatis diperbarui.`);
      await onRefresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Gagal menyimpan transaksi kasir.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 space-y-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari produk di toko..."
          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white"
        />
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {availableProducts.map((p) => (
            <button
              key={p.kode}
              type="button"
              onClick={() => addItem(p)}
              className="text-left bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-3 space-y-1.5 transition-colors"
            >
              <p className="text-xs font-mono-num text-slate-500">{p.kode} · Stok {p.stok}</p>
              <p className="font-semibold text-sm text-slate-900 line-clamp-2">{p.nama}</p>
              <p className="font-bold font-mono-num text-teal-800">{formatRupiah(p.harga_jual)}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 h-fit">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Calculator className="w-5 h-5 text-teal-700" />
          <h2 className="font-bold text-lg text-slate-900">Struk Kasir Toko (POS)</h2>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Pembeli</label>
          <input
            type="text"
            value={namaPembeli}
            onChange={(e) => setNamaPembeli(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 text-sm rounded-xl border border-slate-300"
          />
        </div>

        {posCart.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">Klik produk di sebelah kiri untuk menambahkan.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {posCart.map((it) => {
              const prod = data.produk.find((x) => x.kode === it.kode);
              if (!prod) return null;
              return (
                <div key={it.kode} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{prod.nama}</p>
                    <p className="text-xs font-mono-num text-slate-500">{formatRupiah(prod.harga_jual)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateQty(it.kode, it.qty - 1)}
                      className="w-8 h-8 rounded-lg border border-slate-300 flex items-center justify-center"
                    >
                      {it.qty <= 1 ? <Trash2 className="w-3.5 h-3.5 text-red-600" /> : <Minus className="w-3.5 h-3.5" />}
                    </button>
                    <span className="w-6 text-center text-sm font-mono-num font-bold">{it.qty}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(it.kode, Math.min(prod.stok, it.qty + 1))}
                      className="w-8 h-8 rounded-lg border border-slate-300 flex items-center justify-center"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMetodeBayar('tunai')}
            className={`min-h-[44px] rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-1.5 ${
              metodeBayar === 'tunai' ? 'bg-teal-50 border-teal-700 text-teal-900' : 'border-slate-300'
            }`}
          >
            <Banknote className="w-4 h-4" />
            <span>Tunai</span>
          </button>
          <button
            type="button"
            onClick={() => setMetodeBayar('qris')}
            className={`min-h-[44px] rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-1.5 ${
              metodeBayar === 'qris' ? 'bg-teal-50 border-teal-700 text-teal-900' : 'border-slate-300'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>QRIS</span>
          </button>
        </div>

        <div className="border-t border-slate-100 pt-3 flex justify-between items-center">
          <span className="font-semibold text-slate-700">Total</span>
          <span className="text-2xl font-bold font-mono-num text-teal-800">{formatRupiah(total)}</span>
        </div>

        {msg && <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900">{msg}</div>}

        <button
          type="button"
          disabled={busy || posCart.length === 0}
          onClick={handleCheckoutPos}
          className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-bold text-base"
        >
          {busy ? 'Menyimpan...' : 'Bayar & Selesaikan Transaksi'}
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. STOK BARANG (STOK MASUK & STOK KELUAR LAIN)
 * ============================================================================ */
export const OperatorStok: React.FC<SectionProps> = ({ data, session, onRefresh }) => {
  const [mode, setMode] = useState<'masuk' | 'keluar'>('masuk');
  const [kode, setKode] = useState(data.produk[0]?.kode || '');
  const [jumlah, setJumlah] = useState('1');
  const [alasan, setAlasan] = useState<'rusak' | 'kadaluarsa' | 'diambil_mitra' | 'koreksi'>('rusak');
  const [keterangan, setKeterangan] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      if (mode === 'masuk') {
        await callApi('tambah_stok_masuk', { kode, jumlah: Number(jumlah), keterangan }, session.token);
        setMsg('Stok masuk (titipan baru) berhasil dicatat.');
      } else {
        await callApi('tambah_stok_keluar', { kode, jumlah: Number(jumlah), alasan, keterangan }, session.token);
        setMsg('Stok keluar lain berhasil dicatat.');
      }
      setKeterangan('');
      setJumlah('1');
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Gagal mencatat stok.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode('masuk')}
            className={`px-4 py-2.5 rounded-xl text-sm font-semibold ${
              mode === 'masuk' ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            Stok Masuk (Titipan Baru)
          </button>
          <button
            type="button"
            onClick={() => setMode('keluar')}
            className={`px-4 py-2.5 rounded-xl text-sm font-semibold ${
              mode === 'keluar' ? 'bg-amber-700 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            Stok Keluar Lain (Rusak / Diambil Mitra)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Produk</label>
            <select
              value={kode}
              onChange={(e) => setKode(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
            >
              {data.produk.map((p) => (
                <option key={p.kode} value={p.kode}>
                  {p.kode} - {p.nama} (Stok: {p.stok})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Jumlah</label>
            <input
              type="number"
              min={1}
              required
              value={jumlah}
              onChange={(e) => setJumlah(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm font-mono-num"
            />
          </div>
          {mode === 'keluar' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Alasan</label>
              <select
                value={alasan}
                onChange={(e) => setAlasan(e.target.value as typeof alasan)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="rusak">Rusak</option>
                <option value="kadaluarsa">Kadaluarsa</option>
                <option value="diambil_mitra">Diambil Kembali Mitra</option>
                <option value="koreksi">Koreksi Selisih</option>
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Keterangan</label>
            <input
              type="text"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Catatan..."
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
          >
            <PackagePlus className="w-4 h-4" />
            <span>{busy ? 'Menyimpan...' : 'Simpan Catatan Stok'}</span>
          </button>
        </form>

        {msg && <p className="text-sm font-medium text-teal-800">{msg}</p>}
      </div>

      {/* Riwayat Stok Masuk Terakhir */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <h3 className="font-bold text-slate-900">Riwayat Stok Masuk Terbaru</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2 pr-3">Tanggal</th>
                <th className="py-2 pr-3">Kode</th>
                <th className="py-2 pr-3 text-right">Jumlah</th>
                <th className="py-2 pr-3">Keterangan</th>
                <th className="py-2">Dicatat Oleh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...data.stok_masuk].reverse().slice(0, 20).map((s) => (
                <tr key={s.id}>
                  <td className="py-2 pr-3 text-xs text-slate-500">{formatTanggalPendek(s.tanggal)}</td>
                  <td className="py-2 pr-3 font-mono-num font-semibold">{s.kode}</td>
                  <td className="py-2 pr-3 text-right font-mono-num text-teal-700 font-bold">+{s.jumlah}</td>
                  <td className="py-2 pr-3">{s.keterangan}</td>
                  <td className="py-2 text-slate-600">{s.dicatat_oleh}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. KELOLA PRODUK (TAMBAH / EDIT / SEMBUNYIKAN)
 * ============================================================================ */
export const OperatorProduk: React.FC<SectionProps> = ({ data, session, onRefresh }) => {
  const [editing, setEditing] = useState<Partial<Produk> & { stok_awal?: number; gambar_base64?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [showDrivePicker, setShowDrivePicker] = useState(false);
  const [msg, setMsg] = useState('');
  const [msgError, setMsgError] = useState('');

  const openNew = () => {
    setMsg('');
    setMsgError('');
    setEditing({
      kode: '',
      nama: '',
      id_mitra: data.mitra[0]?.id_mitra || '',
      id_kategori: data.kategori[0]?.id || 'KAT-1',
      satuan: 'bungkus',
      harga_jual: 0,
      jasa_pkk_tipe: 'nominal',
      jasa_pkk_nilai: 1000,
      stok_minimum: 2,
      stok_awal: 0,
      foto_url: '',
      deskripsi: '',
      tampil: 'TRUE',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || processingPhoto) return;
    setBusy(true);
    setMsg('');
    setMsgError('');
    try {
      await callApi('simpan_produk', editing as Record<string, unknown>, session.token);
      setEditing(null);
      await onRefresh();
      setMsg(`Produk "${editing.nama}" berhasil diperbarui dan langsung tampil di toko.`);
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : 'Gagal menyimpan produk.');
    } finally {
      setBusy(false);
    }
  };

  const toggleHide = async (p: Produk) => {
    await callApi('simpan_produk', { ...p, tampil: p.tampil === 'TRUE' ? 'FALSE' : 'TRUE' }, session.token);
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold text-slate-900">Daftar Produk Titip Jual</h2>
        <button
          type="button"
          onClick={openNew}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Produk Baru</span>
        </button>
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-900 font-medium">
          {msg}
        </div>
      )}

      {editing && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <h3 className="font-bold text-lg text-slate-900">{editing.dibuat_pada ? `Edit ${editing.kode}` : 'Produk Baru'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Kode Barang *</label>
              <input
                type="text"
                required
                disabled={Boolean(editing.dibuat_pada)}
                value={editing.kode || ''}
                onChange={(e) => setEditing({ ...editing, kode: e.target.value.toUpperCase() })}
                placeholder="Mis. R0147"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm uppercase"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Produk *</label>
              <input
                type="text"
                required
                value={editing.nama || ''}
                onChange={(e) => setEditing({ ...editing, nama: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Mitra Penitip</label>
              <select
                value={editing.id_mitra || ''}
                onChange={(e) => setEditing({ ...editing, id_mitra: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
              >
                {data.mitra.map((m) => (
                  <option key={m.id_mitra} value={m.id_mitra}>{m.nama}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Kategori</label>
              <select
                value={editing.id_kategori || ''}
                onChange={(e) => setEditing({ ...editing, id_kategori: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
              >
                {data.kategori.map((k) => (
                  <option key={k.id} value={k.id}>{k.nama}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Satuan</label>
              <input
                type="text"
                value={editing.satuan || ''}
                onChange={(e) => setEditing({ ...editing, satuan: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Harga Jual (Rp)</label>
              <input
                type="number"
                min={0}
                required
                value={editing.harga_jual ?? 0}
                onChange={(e) => setEditing({ ...editing, harga_jual: Number(e.target.value) })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tipe Jasa PKK</label>
              <select
                value={editing.jasa_pkk_tipe || 'nominal'}
                onChange={(e) => setEditing({ ...editing, jasa_pkk_tipe: e.target.value as 'nominal' | 'persen' })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="nominal">Nominal per barang (Rp)</option>
                <option value="persen">Persen (%)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nilai Jasa PKK</label>
              <input
                type="number"
                min={0}
                required
                value={editing.jasa_pkk_nilai ?? 0}
                onChange={(e) => setEditing({ ...editing, jasa_pkk_nilai: Number(e.target.value) })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-num"
              />
            </div>
            {!editing.dibuat_pada && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Stok Awal Titipan</label>
                <input
                  type="number"
                  min={0}
                  value={editing.stok_awal ?? 0}
                  onChange={(e) => setEditing({ ...editing, stok_awal: Number(e.target.value) })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-num"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Batas Stok Minimum</label>
              <input
                type="number"
                min={0}
                value={editing.stok_minimum ?? 2}
                onChange={(e) => setEditing({ ...editing, stok_minimum: Number(e.target.value) })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-num"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Deskripsi Singkat Produk</label>
              <input
                type="text"
                value={editing.deskripsi || ''}
                onChange={(e) => setEditing({ ...editing, deskripsi: e.target.value })}
                placeholder="Mis. Gurih renyah buatan ibu-ibu RW 04 Ampel"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="sm:col-span-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center gap-4">
              <img
                src={
                  editing.gambar_base64 ||
                  resolveProductImage(editing.kode || '', editing.foto_url, editing.id_kategori, 240)
                }
                alt={editing.nama || 'Preview Foto'}
                referrerPolicy="no-referrer"
                decoding="async"
                onError={(e) => {
                  const fb = getFallbackProductImage(editing.kode || '', editing.id_kategori);
                  if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
                }}
                className="w-24 h-20 rounded-xl object-cover bg-white border border-slate-200 shrink-0"
              />
              <div className="flex-1 space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Foto Produk (Unggah dari HP/Laptop atau tempel link Google Drive)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setProcessingPhoto(true);
                      setMsgError('');
                      try {
                        const b64 = await fileToCompressedBase64(f, 800, 0.8);
                        setEditing((prev) => (prev ? { ...prev, gambar_base64: b64 } : prev));
                      } catch {
                        setMsgError('Gagal memproses file foto. Coba pilih file JPG/PNG lain.');
                      } finally {
                        setProcessingPhoto(false);
                      }
                    }}
                    className="text-xs flex-1 min-w-[200px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowDrivePicker(true)}
                    className="px-3 py-1.5 rounded-lg border border-teal-300 bg-white text-xs font-semibold text-teal-800 hover:bg-teal-50 inline-flex items-center gap-1.5"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Pilih dari Drive Toko</span>
                  </button>
                  <a
                    href={DRIVE_FOLDER_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Buka Folder Drive
                  </a>
                  {(editing.gambar_base64 || editing.foto_url) && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditing((prev) =>
                          prev ? { ...prev, gambar_base64: undefined, foto_url: '' } : prev
                        )
                      }
                      className="px-2.5 py-1 rounded-lg border border-red-200 bg-white text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Pakai Foto Bawaan
                    </button>
                  )}
                </div>
                {processingPhoto && (
                  <p className="text-xs font-semibold text-teal-700">Sedang mengompres foto...</p>
                )}
                <input
                  type="url"
                  value={editing.foto_url || ''}
                  onChange={(e) =>
                    setEditing((prev) =>
                      prev ? { ...prev, foto_url: e.target.value, gambar_base64: undefined } : prev
                    )
                  }
                  placeholder="Atau tempel URL foto / link Google Drive (opsional)"
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </div>
            </div>
          </div>

          {showDrivePicker && (
            <DriveImagePicker
              token={session.token}
              title={`Pilih Foto untuk ${editing.nama || editing.kode || 'Produk'}`}
              onSelect={(url) =>
                setEditing((prev) => (prev ? { ...prev, foto_url: url, gambar_base64: undefined } : prev))
              }
              onClose={() => setShowDrivePicker(false)}
            />
          )}

          {msgError && <p className="text-sm text-red-700 font-medium">{msgError}</p>}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || processingPhoto}
              className="min-h-[42px] px-5 rounded-xl bg-teal-700 text-white font-semibold text-sm disabled:opacity-60"
            >
              {processingPhoto ? 'Memproses Foto...' : busy ? 'Menyimpan...' : 'Simpan Produk'}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-sm font-semibold">
              Batal
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 text-slate-600 bg-slate-50">
            <tr>
              <th className="py-3 px-4">Produk</th>
              <th className="py-3 px-3 text-right">Harga Jual</th>
              <th className="py-3 px-3 text-right">Jasa PKK</th>
              <th className="py-3 px-3 text-right">Stok</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.produk.map((p) => (
              <tr key={p.kode} className={p.tampil === 'FALSE' ? 'opacity-50 bg-slate-50' : ''}>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={resolveProductImage(p.kode, p.foto_url, p.id_kategori, 240)}
                      alt={p.nama}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        const fb = getFallbackProductImage(p.kode, p.id_kategori);
                        if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
                      }}
                      className="w-10 h-10 rounded-lg object-cover bg-slate-100 shrink-0"
                    />
                    <div>
                      <p className="font-semibold text-slate-900">{p.nama}</p>
                      <p className="text-xs text-slate-500 font-mono-num">{p.kode} · {p.satuan}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3 text-right font-mono-num font-semibold">{formatRupiah(p.harga_jual)}</td>
                <td className="py-3 px-3 text-right font-mono-num text-teal-700">
                  {p.jasa_pkk_tipe === 'persen' ? `${p.jasa_pkk_nilai}%` : formatRupiah(p.jasa_pkk_nilai)}
                </td>
                <td className="py-3 px-3 text-right font-mono-num font-bold">{p.stok}</td>
                <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => {
                      setMsg('');
                      setMsgError('');
                      setEditing({ ...p, gambar_base64: undefined });
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleHide(p)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold inline-flex items-center gap-1 hover:bg-slate-50"
                  >
                    {p.tampil === 'TRUE' ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{p.tampil === 'TRUE' ? 'Sembunyikan' : 'Tampilkan'}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ============================================================================
 * 6. MITRA UMKM
 * ============================================================================ */
export const OperatorMitra: React.FC<SectionProps> = ({ data, session, onRefresh }) => {
  const [editing, setEditing] = useState<Partial<Mitra> | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      await callApi('simpan_mitra', editing as Record<string, unknown>, session.token);
      setEditing(null);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold text-slate-900">Mitra Penitip Barang (UMKM)</h2>
        <button
          type="button"
          onClick={() => setEditing({ nama: '', rw: '', kecamatan: 'Semampir', aktif: 'TRUE' })}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 text-white text-sm font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Mitra</span>
        </button>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Mitra / Warga *</label>
              <input
                type="text"
                required
                value={editing.nama || ''}
                onChange={(e) => setEditing({ ...editing, nama: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">No. HP / WhatsApp</label>
              <input
                type="tel"
                value={editing.no_hp || ''}
                onChange={(e) => setEditing({ ...editing, no_hp: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">RW</label>
              <input
                type="text"
                value={editing.rw || ''}
                onChange={(e) => setEditing({ ...editing, rw: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Alamat Produksi</label>
              <input
                type="text"
                value={editing.alamat_produksi || ''}
                onChange={(e) => setEditing({ ...editing, alamat_produksi: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Kecamatan</label>
              <select
                value={editing.kecamatan || 'Semampir'}
                onChange={(e) => setEditing({ ...editing, kecamatan: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
              >
                {SURABAYA_KECAMATAN.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Bank / E-Wallet</label>
              <input
                type="text"
                value={editing.bank_ewallet || ''}
                onChange={(e) => setEditing({ ...editing, bank_ewallet: e.target.value })}
                placeholder="Mis. BCA / BRI / Dana"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">No. Rekening</label>
              <input
                type="text"
                value={editing.no_rekening || ''}
                onChange={(e) => setEditing({ ...editing, no_rekening: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Atas Nama</label>
              <input
                type="text"
                value={editing.atas_nama || ''}
                onChange={(e) => setEditing({ ...editing, atas_nama: e.target.value })}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="min-h-[42px] px-5 rounded-xl bg-teal-700 text-white text-sm font-semibold">
              {busy ? 'Menyimpan...' : 'Simpan Mitra'}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-sm font-semibold">
              Batal
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="py-3 px-4">ID / Nama Mitra</th>
              <th className="py-3 px-3">RW / Alamat</th>
              <th className="py-3 px-3">Rekening</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.mitra.map((m) => (
              <tr key={m.id_mitra}>
                <td className="py-3 px-4">
                  <p className="font-semibold text-slate-900">{m.nama}</p>
                  <p className="text-xs text-slate-500">{m.id_mitra} · {m.no_hp || 'No HP belum diisi'}</p>
                </td>
                <td className="py-3 px-3 text-slate-700">
                  RW {m.rw} · {m.alamat_produksi}
                </td>
                <td className="py-3 px-3 text-slate-700">
                  {m.bank_ewallet ? `${m.bank_ewallet} ${m.no_rekening} a.n ${m.atas_nama}` : '-'}
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => setEditing(m)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50"
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ============================================================================
 * 7. SETOR KE MITRA
 * ============================================================================ */
export const OperatorSetoran: React.FC<SectionProps> = ({ data, session, onRefresh }) => {
  const [busyMitra, setBusyMitra] = useState('');
  const [metode, setMetode] = useState('Transfer Bank/E-Wallet');
  const [msg, setMsg] = useState('');

  const selesaiSet = useMemo(
    () => new Set(data.pesanan.filter((p) => p.status === 'Selesai').map((p) => p.id_pesanan)),
    [data.pesanan]
  );

  const pendingByMitra = useMemo(() => {
    const groups: Record<string, { penjualan: number; jasa: number; hak: number; qty: number }> = {};
    data.pesanan_detail.forEach((d) => {
      if (d.status_setor === 'belum' && selesaiSet.has(d.id_pesanan)) {
        if (!groups[d.id_mitra]) groups[d.id_mitra] = { penjualan: 0, jasa: 0, hak: 0, qty: 0 };
        groups[d.id_mitra].penjualan += Number(d.subtotal);
        groups[d.id_mitra].jasa += Number(d.jasa_pkk_total);
        groups[d.id_mitra].hak += Number(d.hak_mitra);
        groups[d.id_mitra].qty += Number(d.qty);
      }
    });
    return groups;
  }, [data.pesanan_detail, selesaiSet]);

  const handleSetor = async (idMitra: string) => {
    setBusyMitra(idMitra);
    setMsg('');
    try {
      const res = await callApi<{ id_setoran: string; total_dibayar: number }>(
        'catat_setoran_mitra',
        { id_mitra: idMitra, metode },
        session.token
      );
      setMsg(`Setoran ${res.id_setoran} sebesar ${formatRupiah(res.total_dibayar)} berhasil dicatat.`);
      await onRefresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Gagal mencatat setoran.');
    } finally {
      setBusyMitra('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Tagihan Setor ke Mitra</h2>
            <p className="text-sm text-slate-600">
              Hanya menghitung pesanan berstatus <strong>Selesai</strong>. Uang hak mitra tidak masuk buku kas PKK.
            </p>
          </div>
          <input
            type="text"
            value={metode}
            onChange={(e) => setMetode(e.target.value)}
            placeholder="Metode setor (Tunai/Transfer)"
            className="min-h-[40px] px-3 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        {msg && <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-900">{msg}</div>}

        {Object.keys(pendingByMitra).length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">Semua hak mitra dari pesanan selesai sudah dibayarkan.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {Object.entries(pendingByMitra).map(([idMitra, sum]) => {
              const mitra = data.mitra.find((m) => m.id_mitra === idMitra);
              return (
                <div key={idMitra} className="py-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-slate-900">{mitra?.nama || idMitra}</p>
                    <p className="text-xs text-slate-500">
                      {sum.qty} barang terjual · Penjualan {formatRupiah(sum.penjualan)} · Jasa PKK {formatRupiah(sum.jasa)}
                    </p>
                    {mitra?.bank_ewallet && (
                      <p className="text-xs text-slate-600 mt-0.5">
                        Rekening: {mitra.bank_ewallet} {mitra.no_rekening} a.n {mitra.atas_nama}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Hak Mitra Dibayar</p>
                      <p className="text-xl font-bold font-mono-num text-teal-800">{formatRupiah(sum.hak)}</p>
                    </div>
                    <button
                      type="button"
                      disabled={busyMitra === idMitra}
                      onClick={() => handleSetor(idMitra)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center gap-1.5"
                    >
                      <HandCoins className="w-4 h-4" />
                      <span>Tandai Sudah Dibayar</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <h3 className="font-bold text-slate-900">Riwayat Setoran ke Mitra</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2 pr-3">ID Setoran</th>
                <th className="py-2 pr-3">Tanggal</th>
                <th className="py-2 pr-3">Mitra</th>
                <th className="py-2 pr-3 text-right">Total Penjualan</th>
                <th className="py-2 pr-3 text-right">Jasa PKK</th>
                <th className="py-2 text-right">Dibayar ke Mitra</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...data.setoran_mitra].reverse().map((s) => (
                <tr key={s.id_setoran}>
                  <td className="py-2 pr-3 font-mono-num font-semibold">{s.id_setoran}</td>
                  <td className="py-2 pr-3 text-xs text-slate-500">{formatTanggalPendek(s.tanggal)}</td>
                  <td className="py-2 pr-3">{data.mitra.find((m) => m.id_mitra === s.id_mitra)?.nama || s.id_mitra}</td>
                  <td className="py-2 pr-3 text-right font-mono-num">{formatRupiah(s.total_penjualan)}</td>
                  <td className="py-2 pr-3 text-right font-mono-num">{formatRupiah(s.total_jasa_pkk)}</td>
                  <td className="py-2 text-right font-mono-num font-bold text-teal-700">{formatRupiah(s.total_dibayar)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 8. BUKU KAS
 * ============================================================================ */
export const OperatorKas: React.FC<SectionProps> = ({ data, session, onRefresh }) => {
  const [uraian, setUraian] = useState('');
  const [nominal, setNominal] = useState('');
  const [jenis, setJenis] = useState<'kredit' | 'debet'>('kredit');
  const [kategori, setKategori] = useState<'operasional' | 'lainnya'>('operasional');
  const [saldoAwal, setSaldoAwal] = useState('');
  const [busy, setBusy] = useState(false);

  const handleAddKas = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await callApi('tambah_kas_operasional', { uraian, nominal: Number(nominal), jenis, kategori }, session.token);
      setUraian('');
      setNominal('');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleSetSaldoAwal = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await callApi('set_saldo_awal_kas', { saldo_awal: Number(saldoAwal) }, session.token);
      setSaldoAwal('');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {data.kas.length === 0 && session.peran === 'superadmin' && (
        <form onSubmit={handleSetSaldoAwal} className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px]">
            <label className="block text-sm font-bold text-amber-950 mb-1">
              Saldo Awal Kas (Khusus Setup Pertama Super Admin)
            </label>
            <input
              type="number"
              min={0}
              required
              value={saldoAwal}
              onChange={(e) => setSaldoAwal(e.target.value)}
              placeholder="Contoh: 35500"
              className="w-full min-h-[42px] px-3 rounded-xl border border-amber-300 bg-white text-sm font-mono-num"
            />
          </div>
          <button type="submit" disabled={busy} className="min-h-[42px] px-5 rounded-xl bg-amber-800 text-white text-sm font-semibold">
            Simpan Saldo Awal
          </button>
        </form>
      )}

      <form onSubmit={handleAddKas} className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-600 mb-1">Uraian Pengeluaran / Pemasukan</label>
          <input
            type="text"
            required
            value={uraian}
            onChange={(e) => setUraian(e.target.value)}
            placeholder="Mis. Beli plastik kemasan"
            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Jenis</label>
          <select
            value={jenis}
            onChange={(e) => setJenis(e.target.value as 'kredit' | 'debet')}
            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
          >
            <option value="kredit">Pengeluaran (Kredit)</option>
            <option value="debet">Pemasukan Lain (Debet)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Nominal (Rp)</label>
          <input
            type="number"
            min={1}
            required
            value={nominal}
            onChange={(e) => setNominal(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-num"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          onClick={() => setKategori(jenis === 'kredit' ? 'operasional' : 'lainnya')}
          className="min-h-[42px] px-4 rounded-xl bg-slate-900 text-white text-sm font-semibold"
        >
          Catat ke Kas
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="py-3 px-4">Tanggal</th>
              <th className="py-3 px-3">Uraian</th>
              <th className="py-3 px-3">Kategori</th>
              <th className="py-3 px-3 text-right">Debet</th>
              <th className="py-3 px-3 text-right">Kredit</th>
              <th className="py-3 px-4 text-right">Saldo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {[...data.kas].reverse().map((k) => (
              <tr key={k.id}>
                <td className="py-2.5 px-4 text-xs text-slate-500">{formatTanggalPendek(k.tanggal)}</td>
                <td className="py-2.5 px-3 font-medium text-slate-900">{k.uraian}</td>
                <td className="py-2.5 px-3 text-xs text-slate-600">{k.kategori}</td>
                <td className="py-2.5 px-3 text-right font-mono-num text-teal-700">{k.debet > 0 ? formatRupiah(k.debet) : '-'}</td>
                <td className="py-2.5 px-3 text-right font-mono-num text-red-700">{k.kredit > 0 ? formatRupiah(k.kredit) : '-'}</td>
                <td className="py-2.5 px-4 text-right font-mono-num font-bold text-slate-900">{formatRupiah(k.saldo)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ============================================================================
 * 9. INVENTARIS ASET MILIK TOKO
 * ============================================================================ */
export const OperatorInventaris: React.FC<SectionProps> = ({ data, session, onRefresh }) => {
  const [editing, setEditing] = useState<Partial<Inventaris> | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      await callApi('simpan_inventaris', editing as Record<string, unknown>, session.token);
      setEditing(null);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Inventaris Aset Milik Toko</h2>
          <p className="text-sm text-slate-600">Khusus aset milik TP PKK (etalase, rak, timbangan, meja), bukan barang titipan.</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ nama_aset: '', jumlah: 1, baik: 1, rusak_ringan: 0, rusak_berat: 0, harga: 0 })}
          className="min-h-[42px] px-4 rounded-xl bg-teal-700 text-white text-sm font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Aset</span>
        </button>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Aset *</label>
            <input
              type="text"
              required
              value={editing.nama_aset || ''}
              onChange={(e) => setEditing({ ...editing, nama_aset: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Jumlah Total</label>
            <input
              type="number"
              min={0}
              value={editing.jumlah ?? 1}
              onChange={(e) => setEditing({ ...editing, jumlah: Number(e.target.value) })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Nilai Beli (Rp)</label>
            <input
              type="number"
              min={0}
              value={editing.harga ?? 0}
              onChange={(e) => setEditing({ ...editing, harga: Number(e.target.value) })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Kondisi Baik</label>
            <input
              type="number"
              min={0}
              value={editing.baik ?? 0}
              onChange={(e) => setEditing({ ...editing, baik: Number(e.target.value) })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Rusak Ringan</label>
            <input
              type="number"
              min={0}
              value={editing.rusak_ringan ?? 0}
              onChange={(e) => setEditing({ ...editing, rusak_ringan: Number(e.target.value) })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-num"
            />
          </div>
          <div className="sm:col-span-2 flex gap-2">
            <button type="submit" disabled={busy} className="min-h-[42px] px-5 rounded-xl bg-teal-700 text-white text-sm font-semibold">
              Simpan
            </button>
            <button type="button" onClick={() => setEditing(null)} className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-sm font-semibold">
              Batal
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="py-3 px-4">Nama Aset</th>
              <th className="py-3 px-3 text-right">Jumlah</th>
              <th className="py-3 px-3 text-right">Baik</th>
              <th className="py-3 px-3 text-right">Rusak</th>
              <th className="py-3 px-3 text-right">Nilai Aset</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.inventaris.map((inv) => (
              <tr key={inv.id}>
                <td className="py-3 px-4 font-medium text-slate-900">{inv.nama_aset}</td>
                <td className="py-3 px-3 text-right font-mono-num">{inv.jumlah}</td>
                <td className="py-3 px-3 text-right font-mono-num text-teal-700">{inv.baik}</td>
                <td className="py-3 px-3 text-right font-mono-num text-amber-700">{inv.rusak_ringan + inv.rusak_berat}</td>
                <td className="py-3 px-3 text-right font-mono-num">{formatRupiah(inv.harga)}</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => setEditing(inv)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ============================================================================
 * 10. LAPORAN (5 LAPORAN + FILTER TANGGAL + CETAK + UNDUH EXCEL + TTD KETUA)
 * ============================================================================ */
export const OperatorLaporan: React.FC<SectionProps> = ({ data }) => {
  const [tab, setTab] = useState<'penjualan' | 'stok' | 'kas' | 'mitra' | 'voucher'>('penjualan');
  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');

  const inDateRange = (iso: string) => {
    const d = iso.slice(0, 10);
    if (dari && d < dari) return false;
    if (sampai && d > sampai) return false;
    return true;
  };

  const paidStatuses = new Set(['Dibayar', 'Diproses', 'Siap Diambil', 'Sedang Diantar', 'Selesai']);
  const validOrderIds = new Set(
    data.pesanan.filter((p) => paidStatuses.has(p.status) && inDateRange(p.tanggal)).map((p) => p.id_pesanan)
  );

  // 1. Penjualan per produk
  const penjualanRows = useMemo(() => {
    const map: Record<string, { kode: string; nama: string; qty: number; omzet: number; jasa: number; hak: number }> = {};
    data.pesanan_detail
      .filter((d) => validOrderIds.has(d.id_pesanan))
      .forEach((d) => {
        if (!map[d.kode]) map[d.kode] = { kode: d.kode, nama: d.nama, qty: 0, omzet: 0, jasa: 0, hak: 0 };
        map[d.kode].qty += Number(d.qty);
        map[d.kode].omzet += Number(d.subtotal);
        map[d.kode].jasa += Number(d.jasa_pkk_total);
        map[d.kode].hak += Number(d.hak_mitra);
      });
    return Object.values(map);
  }, [data.pesanan_detail, validOrderIds]);

  // 2. Laporan Stok
  const stokRows = useMemo(() => {
    return data.produk.map((p) => {
      const masuk = data.stok_masuk.filter((s) => s.kode === p.kode && inDateRange(s.tanggal)).reduce((a, b) => a + Number(b.jumlah), 0);
      const terjual = data.pesanan_detail.filter((d) => d.kode === p.kode && validOrderIds.has(d.id_pesanan)).reduce((a, b) => a + Number(b.qty), 0);
      const keluar = data.stok_keluar_lain.filter((k) => k.kode === p.kode && inDateRange(k.tanggal)).reduce((a, b) => a + Number(b.jumlah), 0);
      return { kode: p.kode, nama: p.nama, masuk, terjual, keluar, akhir: p.stok };
    });
  }, [data, dari, sampai]);

  // 3. Laporan Kas
  const kasRows = data.kas.filter((k) => inDateRange(k.tanggal));

  // 4. Laporan per Mitra
  const mitraRows = useMemo(() => {
    return data.mitra.map((m) => {
      const details = data.pesanan_detail.filter((d) => d.id_mitra === m.id_mitra && validOrderIds.has(d.id_pesanan));
      const penjualan = details.reduce((s, d) => s + Number(d.subtotal), 0);
      const hak = details.reduce((s, d) => s + Number(d.hak_mitra), 0);
      const sudah = details.filter((d) => d.status_setor === 'sudah').reduce((s, d) => s + Number(d.hak_mitra), 0);
      return { id: m.id_mitra, nama: m.nama, penjualan, hak, sudah, belum: hak - sudah };
    });
  }, [data, validOrderIds]);

  // 5. Laporan Voucher
  const voucherRows = useMemo(() => {
    return data.voucher.map((v) => {
      const pem = data.pemakaian_voucher.filter((p) => p.kode === v.kode && inDateRange(p.tanggal));
      const subsidi = pem.reduce((s, p) => s + Number(p.potongan), 0);
      return { kode: v.kode, nama: v.nama_promo, kuota: v.kuota, dipakai: pem.length, subsidi };
    });
  }, [data, dari, sampai]);

  const handleExport = () => {
    if (tab === 'penjualan') {
      downloadExcelCsv('Laporan-Penjualan-Ampel', ['Kode', 'Nama Produk', 'Qty Terjual', 'Omzet', 'Jasa PKK', 'Hak Mitra'],
        penjualanRows.map((r) => [r.kode, r.nama, r.qty, r.omzet, r.jasa, r.hak]));
    } else if (tab === 'stok') {
      downloadExcelCsv('Laporan-Stok-Ampel', ['Kode', 'Nama Produk', 'Stok Masuk', 'Terjual', 'Keluar Lain', 'Stok Akhir'],
        stokRows.map((r) => [r.kode, r.nama, r.masuk, r.terjual, r.keluar, r.akhir]));
    } else if (tab === 'kas') {
      downloadExcelCsv('Laporan-Kas-Ampel', ['Tanggal', 'Uraian', 'Kategori', 'Debet', 'Kredit', 'Saldo'],
        kasRows.map((r) => [formatTanggalPendek(r.tanggal), r.uraian, r.kategori, r.debet, r.kredit, r.saldo]));
    } else if (tab === 'mitra') {
      downloadExcelCsv('Laporan-Mitra-Ampel', ['ID Mitra', 'Nama Mitra', 'Penjualan', 'Hak Mitra', 'Sudah Dibayar', 'Belum Dibayar'],
        mitraRows.map((r) => [r.id, r.nama, r.penjualan, r.hak, r.sudah, r.belum]));
    } else {
      downloadExcelCsv('Laporan-Voucher-Ampel', ['Kode', 'Nama Promo', 'Kuota', 'Terpakai', 'Total Subsidi'],
        voucherRows.map((r) => [r.kode, r.nama, r.kuota, r.dipakai, r.subsidi]));
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'penjualan', label: '1. Penjualan' },
            { id: 'stok', label: '2. Stok' },
            { id: 'kas', label: '3. Buku Kas' },
            { id: 'mitra', label: '4. Per Mitra' },
            { id: 'voucher', label: '5. Voucher' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3.5 py-2 rounded-xl text-sm font-semibold ${
                tab === t.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input type="date" value={dari} onChange={(e) => setDari(e.target.value)} className="px-3 py-1.5 rounded-xl border border-slate-300 text-sm" />
          <span className="text-sm text-slate-500">s/d</span>
          <input type="date" value={sampai} onChange={(e) => setSampai(e.target.value)} className="px-3 py-1.5 rounded-xl border border-slate-300 text-sm" />
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-300 text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Excel</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-teal-700 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-lg font-bold text-slate-900">
            {data.pengaturan.nama_toko} — Laporan {tab.toUpperCase()}
          </h2>
          <p className="text-xs text-slate-500">
            Periode: {dari || 'Awal'} s/d {sampai || 'Sekarang'}
          </p>
        </div>

        <div className="overflow-x-auto">
          {tab === 'penjualan' && (
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 pr-3">Kode</th>
                  <th className="py-2 pr-3">Produk</th>
                  <th className="py-2 pr-3 text-right">Qty</th>
                  <th className="py-2 pr-3 text-right">Omzet</th>
                  <th className="py-2 pr-3 text-right">Jasa PKK</th>
                  <th className="py-2 text-right">Hak Mitra</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {penjualanRows.map((r) => (
                  <tr key={r.kode}>
                    <td className="py-2 pr-3 font-mono-num">{r.kode}</td>
                    <td className="py-2 pr-3 font-medium">{r.nama}</td>
                    <td className="py-2 pr-3 text-right font-mono-num">{r.qty}</td>
                    <td className="py-2 pr-3 text-right font-mono-num">{formatRupiah(r.omzet)}</td>
                    <td className="py-2 pr-3 text-right font-mono-num text-teal-700">{formatRupiah(r.jasa)}</td>
                    <td className="py-2 text-right font-mono-num font-semibold">{formatRupiah(r.hak)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'stok' && (
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 pr-3">Kode</th>
                  <th className="py-2 pr-3">Nama Produk</th>
                  <th className="py-2 pr-3 text-right">Stok Masuk</th>
                  <th className="py-2 pr-3 text-right">Terjual</th>
                  <th className="py-2 pr-3 text-right">Keluar Lain</th>
                  <th className="py-2 text-right">Stok Akhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stokRows.map((r) => (
                  <tr key={r.kode}>
                    <td className="py-2 pr-3 font-mono-num">{r.kode}</td>
                    <td className="py-2 pr-3 font-medium">{r.nama}</td>
                    <td className="py-2 pr-3 text-right font-mono-num">{r.masuk}</td>
                    <td className="py-2 pr-3 text-right font-mono-num">{r.terjual}</td>
                    <td className="py-2 pr-3 text-right font-mono-num">{r.keluar}</td>
                    <td className="py-2 text-right font-mono-num font-bold">{r.akhir}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'kas' && (
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 pr-3">Tanggal</th>
                  <th className="py-2 pr-3">Uraian</th>
                  <th className="py-2 pr-3 text-right">Debet</th>
                  <th className="py-2 pr-3 text-right">Kredit</th>
                  <th className="py-2 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kasRows.map((k) => (
                  <tr key={k.id}>
                    <td className="py-2 pr-3 text-xs">{formatTanggalPendek(k.tanggal)}</td>
                    <td className="py-2 pr-3">{k.uraian}</td>
                    <td className="py-2 pr-3 text-right font-mono-num">{k.debet ? formatRupiah(k.debet) : '-'}</td>
                    <td className="py-2 pr-3 text-right font-mono-num">{k.kredit ? formatRupiah(k.kredit) : '-'}</td>
                    <td className="py-2 text-right font-mono-num font-bold">{formatRupiah(k.saldo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'mitra' && (
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 pr-3">Nama Mitra</th>
                  <th className="py-2 pr-3 text-right">Penjualan</th>
                  <th className="py-2 pr-3 text-right">Hak Mitra</th>
                  <th className="py-2 pr-3 text-right">Sudah Dibayar</th>
                  <th className="py-2 text-right">Belum Dibayar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mitraRows.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 pr-3 font-medium">{m.nama}</td>
                    <td className="py-2 pr-3 text-right font-mono-num">{formatRupiah(m.penjualan)}</td>
                    <td className="py-2 pr-3 text-right font-mono-num">{formatRupiah(m.hak)}</td>
                    <td className="py-2 pr-3 text-right font-mono-num text-teal-700">{formatRupiah(m.sudah)}</td>
                    <td className="py-2 text-right font-mono-num font-bold text-amber-700">{formatRupiah(m.belum)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'voucher' && (
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 pr-3">Kode</th>
                  <th className="py-2 pr-3">Nama Promo</th>
                  <th className="py-2 pr-3 text-right">Kuota</th>
                  <th className="py-2 pr-3 text-right">Dipakai</th>
                  <th className="py-2 text-right">Total Subsidi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {voucherRows.map((v) => (
                  <tr key={v.kode}>
                    <td className="py-2 pr-3 font-mono-num font-bold">{v.kode}</td>
                    <td className="py-2 pr-3">{v.nama}</td>
                    <td className="py-2 pr-3 text-right font-mono-num">{v.kuota}</td>
                    <td className="py-2 pr-3 text-right font-mono-num">{v.dipakai}</td>
                    <td className="py-2 text-right font-mono-num text-red-700">{formatRupiah(v.subsidi)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer Cetak Resmi */}
        <div className="pt-8 flex justify-end">
          <div className="text-center space-y-16 min-w-[220px]">
            <p className="text-sm text-slate-700">Mengetahui,<br />Ketua TP PKK Kelurahan Ampel</p>
            <p className="text-sm font-bold text-slate-900 border-t border-slate-400 pt-1">
              {data.pengaturan.nama_penandatangan || 'Ketua TP PKK Kelurahan Ampel'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
