import React, { useEffect, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  FolderOpen,
  GripVertical,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  TicketPercent,
  Upload,
} from 'lucide-react';
import { callApi } from '../../api/client';
import { DRIVE_FOLDER_URL, DriveImagePicker } from './DriveImagePicker';
import {
  AdminDataResponse,
  MenuItem,
  PengaturanMap,
  PromoProduk,
  SessionUser,
  Voucher,
} from '../../types';
import { fileToCompressedBase64, formatRupiah, formatTanggal } from '../../utils/format';
import { normalizeImageUrl } from '../../utils/productImages';
import { buatQrisDinamis, renderQrisDataUrl, validasiPayloadQris } from '../../utils/qris';

interface SuperAdminProps {
  data: AdminDataResponse;
  session: SessionUser;
  onRefresh: () => Promise<void>;
}

/* ============================================================================
 * 1. PENGATURAN TAMPILAN, TOKO & WILAYAH
 * ============================================================================ */
export const SuperAdminPengaturan: React.FC<SuperAdminProps> = ({ data, session, onRefresh }) => {
  const [form, setForm] = useState<PengaturanMap>({ ...data.pengaturan });
  const [logoBase64, setLogoBase64] = useState<string>('');
  const [bannerBase64, setBannerBase64] = useState<string>('');
  const [driveTarget, setDriveTarget] = useState<'logo' | 'banner' | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setForm({ ...data.pengaturan });
  }, [data.pengaturan]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      await callApi(
        'simpan_pengaturan',
        {
          ...form,
          logo_base64: logoBase64 || undefined,
          banner_base64: bannerBase64 || undefined,
        },
        session.token
      );
      setLogoBase64('');
      setBannerBase64('');
      setMsg('Pengaturan toko berhasil disimpan.');
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-900">Identitas &amp; Tampilan Toko</h2>
          <a
            href={DRIVE_FOLDER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Buka Folder Gambar Google Drive</span>
          </a>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Nama Toko</label>
            <input
              type="text"
              value={form.nama_toko || ''}
              onChange={(e) => setForm({ ...form, nama_toko: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Warna Utama</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={form.warna_utama || '#0F766E'}
                onChange={(e) => setForm({ ...form, warna_utama: e.target.value })}
                className="w-12 h-10 rounded-lg border border-slate-300 cursor-pointer"
              />
              <input
                type="text"
                value={form.warna_utama || '#0F766E'}
                onChange={(e) => setForm({ ...form, warna_utama: e.target.value })}
                className="flex-1 min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-num"
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-semibold text-slate-700 mb-1">Judul Banner Beranda</label>
            <input
              type="text"
              value={form.teks_banner || ''}
              onChange={(e) => setForm({ ...form, teks_banner: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-semibold text-slate-700 mb-1">Teks Pengumuman</label>
            <textarea
              rows={2}
              value={form.pengumuman || ''}
              onChange={(e) => setForm({ ...form, pengumuman: e.target.value })}
              className="w-full p-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-700">Logo Toko (tampil di header &amp; tengah QRIS)</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setLogoBase64(await fileToCompressedBase64(f, 400, 0.85));
                }}
                className="text-xs flex-1 min-w-[180px]"
              />
              <button
                type="button"
                onClick={() => setDriveTarget('logo')}
                className="px-2.5 py-1.5 rounded-lg border border-teal-300 bg-white text-xs font-semibold text-teal-800 hover:bg-teal-50 inline-flex items-center gap-1"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Pilih dari Drive</span>
              </button>
            </div>
            {(logoBase64 || form.logo_url) && (
              <div className="mt-2 flex items-center gap-3">
                <img
                  src={logoBase64 || normalizeImageUrl(form.logo_url)}
                  alt="Logo"
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-lg object-cover border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => {
                    setLogoBase64('');
                    setForm({ ...form, logo_url: '' });
                  }}
                  className="text-xs font-semibold text-red-700 hover:underline"
                >
                  Hapus Logo
                </button>
              </div>
            )}
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-700">Gambar Banner Beranda</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setBannerBase64(await fileToCompressedBase64(f, 1200, 0.82));
                }}
                className="text-xs flex-1 min-w-[180px]"
              />
              <button
                type="button"
                onClick={() => setDriveTarget('banner')}
                className="px-2.5 py-1.5 rounded-lg border border-teal-300 bg-white text-xs font-semibold text-teal-800 hover:bg-teal-50 inline-flex items-center gap-1"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Pilih dari Drive</span>
              </button>
            </div>
            {(bannerBase64 || form.banner_url) && (
              <div className="mt-2 flex items-center gap-3">
                <img
                  src={bannerBase64 || normalizeImageUrl(form.banner_url)}
                  alt="Preview Banner"
                  referrerPolicy="no-referrer"
                  className="h-14 w-24 rounded-lg object-cover border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => {
                    setBannerBase64('');
                    setForm({ ...form, banner_url: '' });
                  }}
                  className="text-xs font-semibold text-red-700 hover:underline"
                >
                  Pakai Banner Bawaan
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {driveTarget && (
        <DriveImagePicker
          token={session.token}
          title={driveTarget === 'logo' ? 'Pilih Logo Toko dari Google Drive' : 'Pilih Banner Beranda dari Google Drive'}
          onSelect={(url) => {
            if (driveTarget === 'logo') {
              setLogoBase64('');
              setForm((prev) => ({ ...prev, logo_url: url }));
            } else {
              setBannerBase64('');
              setForm((prev) => ({ ...prev, banner_url: url }));
            }
          }}
          onClose={() => setDriveTarget(null)}
        />
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <h2 className="text-xl font-bold text-slate-900">Operasional, Pengantaran &amp; Wilayah Surabaya</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-semibold text-slate-700 mb-1">Alamat Toko</label>
            <input
              type="text"
              value={form.alamat_toko || ''}
              onChange={(e) => setForm({ ...form, alamat_toko: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">No. WhatsApp Toko</label>
            <input
              type="tel"
              value={form.no_wa_toko || ''}
              onChange={(e) => setForm({ ...form, no_wa_toko: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Nama Penandatangan Laporan</label>
            <input
              type="text"
              value={form.nama_penandatangan || ''}
              onChange={(e) => setForm({ ...form, nama_penandatangan: e.target.value })}
              placeholder="Ketua TP PKK Kelurahan Ampel"
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Jam Buka</label>
            <input
              type="time"
              value={form.jam_buka || '08:00'}
              onChange={(e) => setForm({ ...form, jam_buka: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Jam Tutup</label>
            <input
              type="time"
              value={form.jam_tutup || '17:00'}
              onChange={(e) => setForm({ ...form, jam_tutup: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Biaya Antar (Rp)</label>
            <input
              type="number"
              min={0}
              value={form.biaya_antar || '5000'}
              onChange={(e) => setForm({ ...form, biaya_antar: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Gratis Ongkir Min. Belanja (Rp)</label>
            <input
              type="number"
              min={0}
              value={form.minimal_belanja_antar || '50000'}
              onChange={(e) => setForm({ ...form, minimal_belanja_antar: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-num"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2">
          <label className="inline-flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.toko_buka !== 'FALSE'}
              onChange={(e) => setForm({ ...form, toko_buka: e.target.checked ? 'TRUE' : 'FALSE' })}
              className="w-5 h-5 accent-teal-700"
            />
            <span className="text-sm font-semibold text-slate-800">Toko Sedang Buka (Terima Pesanan)</span>
          </label>

          <label className="inline-flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.batasi_surabaya === 'TRUE'}
              onChange={(e) => setForm({ ...form, batasi_surabaya: e.target.checked ? 'TRUE' : 'FALSE' })}
              className="w-5 h-5 accent-teal-700"
            />
            <span className="text-sm font-semibold text-slate-800">Batasi Pembeli Hanya Kota Surabaya</span>
          </label>
        </div>
      </div>

      {msg && <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-sm">{msg}</div>}

      <button
        type="submit"
        disabled={busy}
        className="min-h-[48px] px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-base inline-flex items-center gap-2"
      >
        <Save className="w-5 h-5" />
        <span>{busy ? 'Menyimpan...' : 'Simpan Semua Pengaturan'}</span>
      </button>
    </form>
  );
};

/* ============================================================================
 * 2. QRIS DINAMIS OTOMATIS (SCANNER jsqr + VALIDATOR CRC + KODE UNIK)
 * ============================================================================ */
export const SuperAdminQris: React.FC<SuperAdminProps> = ({ data, session, onRefresh }) => {
  const [payload, setPayload] = useState(data.pengaturan.qris_payload || '');
  const [merchantName, setMerchantName] = useState(data.pengaturan.qris_nama_merchant || '');
  const [kodeUnik, setKodeUnik] = useState(data.pengaturan.kode_unik_qris !== 'FALSE');
  const [qrisBase64, setQrisBase64] = useState('');
  const [previewDinamis, setPreviewDinamis] = useState('');
  const [scanError, setScanError] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setPayload(data.pengaturan.qris_payload || '');
    setMerchantName(data.pengaturan.qris_nama_merchant || '');
    setKodeUnik(data.pengaturan.kode_unik_qris !== 'FALSE');
  }, [data.pengaturan]);

  const validation = validasiPayloadQris(payload);

  useEffect(() => {
    if (!validation.valid) {
      setPreviewDinamis('');
      return;
    }
    let active = true;
    (async () => {
      try {
        const din = buatQrisDinamis(payload, 25000);
        const url = await renderQrisDataUrl(din, data.pengaturan.logo_url || undefined, 320);
        if (active) setPreviewDinamis(url);
      } catch {
        if (active) setPreviewDinamis('');
      }
    })();
    return () => {
      active = false;
    };
  }, [payload, validation.valid, data.pengaturan.logo_url]);

  const handleImageUpload = (file: File) => {
    setScanError('');
    setMsg('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, img.width, img.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height);
        if (!decoded || !decoded.data) {
          setScanError('Gambar QR tidak terbaca. Pastikan foto QRIS jelas dan tidak terpotong.');
          return;
        }
        setPayload(decoded.data);
        const check = validasiPayloadQris(decoded.data);
        if (check.merchantName) setMerchantName(check.merchantName);
        setQrisBase64(String(reader.result));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validation.valid) {
      setScanError(validation.error || 'Payload QRIS belum valid.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      await callApi(
        'simpan_qris',
        {
          qris_payload: payload,
          qris_nama_merchant: merchantName || validation.merchantName,
          qris_base64: qrisBase64 || undefined,
          kode_unik_qris: kodeUnik ? 'TRUE' : 'FALSE',
        },
        session.token
      );
      setMsg('Pengaturan QRIS dinamis berhasil disimpan dan langsung aktif untuk pesanan baru.');
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Gagal menyimpan QRIS.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Catatan Penting */}
      <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-amber-950">
        <AlertCircle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-sm space-y-1 leading-relaxed">
          <p className="font-bold">Catatan Penting Pembayaran QRIS</p>
          <p>
            QRIS ini <strong>tidak otomatis mengonfirmasi pembayaran</strong> (tidak memakai payment gateway). Pembayaran dikonfirmasi oleh Operator dengan mengecek mutasi di aplikasi merchant, dibantu bukti bayar yang diunggah pelanggan.
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <QrCode className="w-6 h-6 text-teal-700" />
          <h2 className="text-xl font-bold text-slate-900">Unggah &amp; Kelola QRIS Statis Toko</h2>
        </div>

        <label className="min-h-[56px] px-4 py-4 rounded-xl border border-dashed border-slate-400 bg-slate-50 hover:bg-slate-100 cursor-pointer flex items-center justify-center gap-2.5 text-sm font-semibold text-slate-800">
          <Upload className="w-5 h-5 text-teal-700" />
          <span>Pilih Gambar QRIS Statis (dari aplikasi merchant bank / e-wallet)</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImageUpload(f);
            }}
          />
        </label>

        {scanError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">{scanError}</div>
        )}

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">Payload EMVCo QRIS</label>
          <textarea
            rows={3}
            value={payload}
            onChange={(e) => setPayload(e.target.value)}
            placeholder="000201010211..."
            className="w-full p-3 rounded-xl border border-slate-300 text-xs font-mono-num"
          />
        </div>

        {payload && (
          <div
            className={`p-4 rounded-xl border text-sm space-y-1 ${
              validation.valid ? 'bg-teal-50 border-teal-200 text-teal-950' : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              {validation.valid ? <CheckCircle2 className="w-5 h-5 text-teal-700" /> : <AlertCircle className="w-5 h-5 text-red-700" />}
              <span>{validation.valid ? 'Payload QRIS Valid (5802ID & CRC16 Cocok)' : validation.error}</span>
            </div>
            {validation.merchantName && (
              <p>
                Merchant (Tag 59): <strong>{validation.merchantName}</strong> · Kota (Tag 60): <strong>{validation.merchantCity || '-'}</strong>
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Nama Tampilan Merchant</label>
            <input
              type="text"
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
            />
            <label className="inline-flex items-center gap-2.5 mt-4 cursor-pointer">
              <input
                type="checkbox"
                checked={kodeUnik}
                onChange={(e) => setKodeUnik(e.target.checked)}
                className="w-5 h-5 accent-teal-700"
              />
              <span className="text-sm font-semibold text-slate-800">
                Tambahkan Kode Unik 1–99 Rupiah (dicatat sebagai pendapatan kas kategori lainnya)
              </span>
            </label>
          </div>

          {previewDinamis && (
            <div className="text-center p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <p className="text-xs font-semibold text-slate-600 mb-2">Contoh QRIS Dinamis (Rp25.000)</p>
              <img src={previewDinamis} alt="Preview QRIS Dinamis" className="w-40 h-40 mx-auto rounded-lg" />
            </div>
          )}
        </div>

        {msg && <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-900">{msg}</div>}

        <button
          type="submit"
          disabled={busy}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm inline-flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          <span>{busy ? 'Menyimpan...' : 'Simpan Pengaturan QRIS'}</span>
        </button>
      </form>
    </div>
  );
};

/* ============================================================================
 * 3. PROMO & VOUCHER + HARGA CORET PRODUK
 * ============================================================================ */
export const SuperAdminVoucher: React.FC<SuperAdminProps> = ({ data, session, onRefresh }) => {
  const [editing, setEditing] = useState<Partial<Voucher> | null>(null);
  const [busy, setBusy] = useState(false);

  // Harga coret per produk
  const [promoProduk, setPromoProduk] = useState<Record<string, PromoProduk>>(() => {
    try {
      return JSON.parse(data.pengaturan.promo_produk_json || '{}') as Record<string, PromoProduk>;
    } catch {
      return {};
    }
  });
  const [selectedProdKode, setSelectedProdKode] = useState(data.produk[0]?.kode || '');
  const [hargaCoretInput, setHargaCoretInput] = useState('');

  const totalSubsidi = data.pemakaian_voucher.reduce((s, p) => s + Number(p.potongan || 0), 0);

  const handleSaveVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      await callApi('simpan_voucher', editing as Record<string, unknown>, session.token);
      setEditing(null);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveHargaCoret = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProdKode) return;
    const next = { ...promoProduk };
    const val = Number(hargaCoretInput);
    if (!val || val <= 0) {
      delete next[selectedProdKode];
    } else {
      next[selectedProdKode] = { harga_coret: val };
    }
    setPromoProduk(next);
    setBusy(true);
    try {
      await callApi('simpan_pengaturan', { promo_produk_json: JSON.stringify(next) }, session.token);
      setHargaCoretInput('');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Dashboard Ringkas Voucher */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-sm text-slate-600">Voucher Aktif</p>
          <p className="text-3xl font-bold font-mono-num text-slate-900 mt-1">
            {data.voucher.filter((v) => v.aktif === 'TRUE').length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-sm text-slate-600">Total Pemakaian</p>
          <p className="text-3xl font-bold font-mono-num text-teal-700 mt-1">
            {data.pemakaian_voucher.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-sm text-slate-600">Total Subsidi Kas PKK</p>
          <p className="text-2xl font-bold font-mono-num text-amber-800 mt-1">{formatRupiah(totalSubsidi)}</p>
        </div>
      </div>

      {/* Daftar & Form Voucher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <TicketPercent className="w-5 h-5 text-teal-700" />
            <h2 className="text-lg font-bold text-slate-900">Voucher &amp; Promo Toko</h2>
          </div>
          <button
            type="button"
            onClick={() =>
              setEditing({
                kode: '',
                nama_promo: '',
                tipe: 'nominal',
                nilai: 3000,
                maks_potongan: 0,
                minimal_belanja: 30000,
                kuota: 50,
                maks_per_pelanggan: 1,
                berlaku_mulai: '2026-01-01',
                berlaku_sampai: '2027-12-31',
                khusus_produk: '',
                aktif: 'TRUE',
                tampil_di_beranda: 'TRUE',
              })
            }
            className="min-h-[40px] px-4 rounded-xl bg-teal-700 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Voucher</span>
          </button>
        </div>

        {editing && (
          <form onSubmit={handleSaveVoucher} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Kode Voucher *</label>
              <input
                type="text"
                required
                value={editing.kode || ''}
                onChange={(e) => setEditing({ ...editing, kode: e.target.value.toUpperCase() })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm uppercase"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Nama Promo (tampil ke warga) *</label>
              <input
                type="text"
                required
                value={editing.nama_promo || ''}
                onChange={(e) => setEditing({ ...editing, nama_promo: e.target.value })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Tipe</label>
              <select
                value={editing.tipe || 'nominal'}
                onChange={(e) => setEditing({ ...editing, tipe: e.target.value as Voucher['tipe'] })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="nominal">Potongan Nominal (Rp)</option>
                <option value="persen">Potongan Persen (%)</option>
                <option value="gratis_antar">Gratis Ongkos Antar</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Nilai Potongan</label>
              <input
                type="number"
                min={0}
                value={editing.nilai ?? 0}
                onChange={(e) => setEditing({ ...editing, nilai: Number(e.target.value) })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Maks. Potongan (untuk %)</label>
              <input
                type="number"
                min={0}
                value={editing.maks_potongan ?? 0}
                onChange={(e) => setEditing({ ...editing, maks_potongan: Number(e.target.value) })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Minimal Belanja (Rp)</label>
              <input
                type="number"
                min={0}
                value={editing.minimal_belanja ?? 0}
                onChange={(e) => setEditing({ ...editing, minimal_belanja: Number(e.target.value) })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Kuota Total</label>
              <input
                type="number"
                min={0}
                value={editing.kuota ?? 0}
                onChange={(e) => setEditing({ ...editing, kuota: Number(e.target.value) })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Maks. per No. HP</label>
              <input
                type="number"
                min={0}
                value={editing.maks_per_pelanggan ?? 1}
                onChange={(e) => setEditing({ ...editing, maks_per_pelanggan: Number(e.target.value) })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Berlaku Mulai</label>
              <input
                type="date"
                value={String(editing.berlaku_mulai || '').slice(0, 10)}
                onChange={(e) => setEditing({ ...editing, berlaku_mulai: e.target.value })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Berlaku Sampai</label>
              <input
                type="date"
                value={String(editing.berlaku_sampai || '').slice(0, 10)}
                onChange={(e) => setEditing({ ...editing, berlaku_sampai: e.target.value })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Khusus Produk (kode, pisah koma)</label>
              <input
                type="text"
                value={editing.khusus_produk || ''}
                onChange={(e) => setEditing({ ...editing, khusus_produk: e.target.value })}
                placeholder="Kosong = semua produk"
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
            <div className="sm:col-span-3 flex flex-wrap items-center gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={editing.aktif !== 'FALSE'}
                  onChange={(e) => setEditing({ ...editing, aktif: e.target.checked ? 'TRUE' : 'FALSE' })}
                  className="w-4 h-4 accent-teal-700"
                />
                <span>Voucher Aktif</span>
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={editing.tampil_di_beranda === 'TRUE'}
                  onChange={(e) => setEditing({ ...editing, tampil_di_beranda: e.target.checked ? 'TRUE' : 'FALSE' })}
                  className="w-4 h-4 accent-teal-700"
                />
                <span>Tampilkan sebagai Kartu Promo di Beranda</span>
              </label>
            </div>
            <div className="sm:col-span-3 flex gap-2">
              <button type="submit" disabled={busy} className="min-h-[40px] px-5 rounded-xl bg-teal-700 text-white text-sm font-semibold">
                Simpan Voucher
              </button>
              <button type="button" onClick={() => setEditing(null)} className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-sm font-semibold">
                Batal
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2 pr-3">Kode</th>
                <th className="py-2 pr-3">Promo</th>
                <th className="py-2 pr-3 text-right">Terpakai / Kuota</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.voucher.map((v) => (
                <tr key={v.kode}>
                  <td className="py-2.5 pr-3 font-mono-num font-bold">{v.kode}</td>
                  <td className="py-2.5 pr-3">{v.nama_promo}</td>
                  <td className="py-2.5 pr-3 text-right font-mono-num">
                    {v.terpakai} / {v.kuota || '∞'} (sisa {v.kuota ? Math.max(0, v.kuota - v.terpakai) : '∞'})
                  </td>
                  <td className="py-2.5 pr-3 text-xs">
                    {v.aktif === 'TRUE' ? 'Aktif' : 'Nonaktif'}
                    {v.tampil_di_beranda === 'TRUE' ? ' · Beranda' : ''}
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setEditing(v)}
                      className="px-3 py-1 rounded-lg border border-slate-300 text-xs font-semibold"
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

      {/* Harga Coret Produk */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <h3 className="text-lg font-bold text-slate-900">Harga Coret Produk (Label Promo)</h3>
        <form onSubmit={handleSaveHargaCoret} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Pilih Produk</label>
            <select
              value={selectedProdKode}
              onChange={(e) => setSelectedProdKode(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
            >
              {data.produk.map((p) => (
                <option key={p.kode} value={p.kode}>
                  {p.kode} - {p.nama} ({formatRupiah(p.harga_jual)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Harga Coret Sebelum Diskon (0 = hapus)</label>
            <input
              type="number"
              min={0}
              value={hargaCoretInput}
              onChange={(e) => setHargaCoretInput(e.target.value)}
              placeholder="Mis. 28000"
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-num"
            />
          </div>
          <button type="submit" disabled={busy} className="min-h-[42px] px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold">
            Terapkan Harga Coret
          </button>
        </form>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. KELOLA MENU (DRAG & DROP + EDIT LABEL / IKON / TAMPIL)
 * ============================================================================ */
export const SuperAdminMenu: React.FC<SuperAdminProps> = ({ data, session, onRefresh }) => {
  const [menus, setMenus] = useState<MenuItem[]>([...data.menu]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setMenus([...data.menu]);
  }, [data.menu]);

  const moveItem = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= menus.length) return;
    const copy = [...menus];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    // Re-assign urutan per peran
    const counters: Record<string, number> = {};
    const updated = copy.map((m) => {
      counters[m.peran] = (counters[m.peran] || 0) + 1;
      return { ...m, urutan: counters[m.peran] };
    });
    setMenus(updated);
  };

  const handleSave = async () => {
    setBusy(true);
    setMsg('');
    try {
      await callApi('simpan_menu', { menus }, session.token);
      setMsg('Susunan menu berhasil disimpan.');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Kelola Menu Aplikasi</h2>
          <p className="text-sm text-slate-600">Geser baris (drag &amp; drop) atau gunakan panah untuk mengatur urutan menu tiap peran.</p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleSave}
          className="min-h-[44px] px-5 rounded-xl bg-teal-700 text-white text-sm font-semibold inline-flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          <span>{busy ? 'Menyimpan...' : 'Simpan Susunan Menu'}</span>
        </button>
      </div>

      {msg && <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-900">{msg}</div>}

      <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
        {menus.map((m, idx) => (
          <div
            key={`${m.peran}-${m.id_menu}`}
            draggable
            onDragStart={() => setDragIndex(idx)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIndex !== null && dragIndex !== idx) moveItem(dragIndex, idx);
              setDragIndex(null);
            }}
            className="p-3.5 flex flex-wrap items-center gap-3 hover:bg-slate-50"
          >
            <GripVertical className="w-5 h-5 text-slate-400 cursor-grab shrink-0" />
            <span className="text-xs font-mono-num font-bold text-slate-500 w-24 shrink-0 uppercase">{m.peran}</span>
            <input
              type="text"
              value={m.label}
              onChange={(e) =>
                setMenus((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
              }
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 text-sm font-medium flex-1 min-w-[140px]"
            />
            <input
              type="text"
              value={m.ikon}
              onChange={(e) =>
                setMenus((prev) => prev.map((x, i) => (i === idx ? { ...x, ikon: e.target.value } : x)))
              }
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs font-mono w-32"
              title="Nama ikon Lucide"
            />
            <label className="inline-flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={m.tampil === 'TRUE'}
                onChange={(e) =>
                  setMenus((prev) =>
                    prev.map((x, i) => (i === idx ? { ...x, tampil: e.target.checked ? 'TRUE' : 'FALSE' } : x))
                  )
                }
                className="w-4 h-4 accent-teal-700"
              />
              <span>Tampil</span>
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => moveItem(idx, idx - 1)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-white"
                aria-label="Naikkan"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => moveItem(idx, idx + 1)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-white"
                aria-label="Turunkan"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. KELOLA PENGGUNA (OPERATOR & SUPER ADMIN)
 * ============================================================================ */
export const SuperAdminPengguna: React.FC<SuperAdminProps> = ({ data, session, onRefresh }) => {
  const [username, setUsername] = useState('');
  const [nama, setNama] = useState('');
  const [noHp, setNoHp] = useState('');
  const [peran, setPeran] = useState<'operator' | 'superadmin'>('operator');
  const [password, setPassword] = useState('ampel2026');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      await callApi('simpan_pengguna', { username, nama, no_hp: noHp, peran, password }, session.token);
      setUsername('');
      setNama('');
      setNoHp('');
      setMsg('Pengguna baru berhasil ditambahkan.');
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Gagal menambah pengguna.');
    } finally {
      setBusy(false);
    }
  };

  const toggleAktif = async (u: NonNullable<AdminDataResponse['pengguna']>[number]) => {
    await callApi(
      'simpan_pengguna',
      { id: u.id, username: u.username, nama: u.nama, no_hp: u.no_hp, peran: u.peran, aktif: u.aktif === 'TRUE' ? 'FALSE' : 'TRUE' },
      session.token
    );
    await onRefresh();
  };

  const resetPassword = async (id: string) => {
    await callApi('reset_password_pengguna', { id, password_baru: 'ampel2026' }, session.token);
    setMsg('Kata sandi direset ke "ampel2026". Pengguna wajib mengganti saat masuk berikutnya.');
    await onRefresh();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Tambah Operator / Pengelola Baru</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username (tanpa spasi)"
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="text"
            required
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Nama Lengkap"
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="tel"
            value={noHp}
            onChange={(e) => setNoHp(e.target.value)}
            placeholder="No. WhatsApp"
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
          />
          <select
            value={peran}
            onChange={(e) => setPeran(e.target.value as 'operator' | 'superadmin')}
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm"
          >
            <option value="operator">Operator</option>
            <option value="superadmin">Super Admin</option>
          </select>
          <input
            type="text"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Kata sandi awal"
            className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
          />
          <button type="submit" disabled={busy} className="min-h-[42px] px-4 rounded-xl bg-teal-700 text-white text-sm font-semibold">
            Tambah Akun
          </button>
        </div>
        {msg && <p className="text-sm text-teal-800">{msg}</p>}
      </form>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="py-3 px-4">Username / Nama</th>
              <th className="py-3 px-3">Peran</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(data.pengguna || []).map((u) => (
              <tr key={u.id}>
                <td className="py-3 px-4">
                  <p className="font-semibold text-slate-900">{u.nama}</p>
                  <p className="text-xs text-slate-500">@{u.username} · {u.no_hp || '-'}</p>
                </td>
                <td className="py-3 px-3 uppercase text-xs font-semibold">{u.peran}</td>
                <td className="py-3 px-3 text-xs">{u.aktif === 'TRUE' ? 'Aktif' : 'Nonaktif'}</td>
                <td className="py-3 px-4 text-right space-x-2">
                  <button
                    type="button"
                    onClick={() => resetPassword(u.id)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reset Sandi</span>
                  </button>
                  {u.id !== session.id_pengguna && (
                    <button
                      type="button"
                      onClick={() => toggleAktif(u)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                    >
                      {u.aktif === 'TRUE' ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  )}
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
 * 6. LOG AKTIVITAS
 * ============================================================================ */
export const SuperAdminLog: React.FC<SuperAdminProps> = ({ data }) => {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
          <tr>
            <th className="py-3 px-4">Waktu</th>
            <th className="py-3 px-3">Pengguna</th>
            <th className="py-3 px-3">Aksi</th>
            <th className="py-3 px-4">Detail</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {(data.log || []).map((l, idx) => (
            <tr key={idx}>
              <td className="py-2.5 px-4 text-xs text-slate-500 whitespace-nowrap">{formatTanggal(l.waktu)}</td>
              <td className="py-2.5 px-3 font-medium text-slate-900">{l.pengguna}</td>
              <td className="py-2.5 px-3 font-mono-num text-xs font-semibold text-teal-800">{l.aksi}</td>
              <td className="py-2.5 px-4 text-slate-700">{l.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
