import {
  AdminDataResponse,
  Inventaris,
  KasEntry,
  Kategori,
  LogEntry,
  MenuItem,
  Mitra,
  PemakaianVoucher,
  PengaturanMap,
  Pengguna,
  Pesanan,
  PesananDetail,
  Produk,
  PublicDataResponse,
  SessionUser,
  SetoranMitra,
  StokKeluarLain,
  StokMasuk,
  Voucher,
} from '../types';
import { isValidIndoPhone, normalizeIndoPhone } from '../utils/format';
import { HERO_IMAGE_PATH, resolveProductImage } from '../utils/productImages';
import { crc16Ccitt } from '../utils/qris';
import { SURABAYA_KECAMATAN } from '../utils/surabaya';

const DB_STORAGE_KEY = 'toko_pkk_ampel_local_db_v1';

interface InternalUser extends Pengguna {
  password_hash: string;
  salt: string;
}

interface InternalSession {
  token: string;
  id_pengguna: string;
  peran: 'superadmin' | 'operator';
  kadaluarsa: string;
}

interface LocalDatabase {
  pengaturan: PengaturanMap;
  menu: MenuItem[];
  pengguna: InternalUser[];
  sesi: InternalSession[];
  pelanggan: AdminDataResponse['pelanggan'];
  mitra: Mitra[];
  kategori: Kategori[];
  produk: Produk[];
  stok_masuk: StokMasuk[];
  stok_keluar_lain: StokKeluarLain[];
  pesanan: Pesanan[];
  pesanan_detail: PesananDetail[];
  voucher: Voucher[];
  pemakaian_voucher: PemakaianVoucher[];
  setoran_mitra: SetoranMitra[];
  kas: KasEntry[];
  inventaris: Inventaris[];
  log: LogEntry[];
}

async function sha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (h * 31 + text.charCodeAt(i)) >>> 0;
  }
  return h.toString(16).padStart(64, '0');
}

function randomStr(len = 24): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

function buildDemoStaticQris(): string {
  const body =
    '00020101021126610014ID.CO.QRIS.WWW0118936009140000000001021000000000010303UMI5204549953033605802ID5923TOKO PKK KELURAHAN AMPEL6008SURABAYA610560151';
  return `${body}6304${crc16Ccitt(`${body}6304`)}`;
}

async function createInitialDatabase(): Promise<LocalDatabase> {
  const now = new Date().toISOString();
  const salt = 'ampel_salt_2026';
  const passwordHash = await sha256Hex(`${salt}:ampel2026`);

  const seedProducts: Array<[string, string, string, string, string, number, number, number]> = [
    ['R0021', 'Mug Suvenir', 'MTR-RW02', 'KAT-5', 'pcs', 25000, 2500, 2],
    ['R0022', 'Jelly Jeruk', 'MTR-RW02', 'KAT-1', 'bungkus', 12000, 2000, 5],
    ['R0023', 'Coklat Cadbury', 'MTR-RW02', 'KAT-1', 'bungkus', 12000, 2000, 3],
    ['R0024', 'Coklat Turki', 'MTR-RW02', 'KAT-1', 'bungkus', 12000, 2000, 3],
    ['R0025', 'Coklat Kerikil', 'MTR-RW02', 'KAT-1', 'bungkus', 27000, 2000, 4],
    ['R0026', 'Kue Nastar', 'MTR-RW02', 'KAT-2', 'toples', 40000, 2000, 0],
    ['R0027', 'Kacang Goreng', 'MTR-RW02', 'KAT-1', 'bungkus', 8000, 1000, 5],
    ['R0041', 'Bando', 'MTR-RW04', 'KAT-5', 'pcs', 20000, 2000, 3],
    ['R0042', 'Tas Ampel', 'MTR-RW04', 'KAT-5', 'pcs', 15000, 1500, 2],
    ['R0043', 'Opak Gulung', 'MTR-RW04', 'KAT-1', 'bungkus', 6000, 1000, 3],
    ['R0044', 'Stik Kelor', 'MTR-RW04', 'KAT-1', 'bungkus', 16000, 1000, 4],
    ['R0045', 'Kacang Koro', 'MTR-RW04', 'KAT-1', 'bungkus', 6000, 1000, 5],
    ['R0046', 'Pastel Cumi', 'MTR-RW04', 'KAT-2', 'bungkus', 35000, 1500, 1],
    ['R0101', 'Sambal Bu Tin', 'MTR-RW10', 'KAT-4', 'botol', 17500, 2500, 0],
    ['R0141', 'Kripik Pisang Gula Aren', 'MTR-RW14', 'KAT-1', 'bungkus', 25000, 2000, 2],
    ['R0142', 'Kripik Pisang Coklat Lumer', 'MTR-RW14', 'KAT-1', 'bungkus', 25000, 2000, 0],
    ['R0143', 'Kripik Pisang Mente Susu', 'MTR-RW14', 'KAT-1', 'bungkus', 25000, 2000, 1],
    ['R0144', 'Kripik Pisang Susu Keju', 'MTR-RW14', 'KAT-1', 'bungkus', 25000, 2000, 1],
    ['R0145', 'Kripik Pisang Tiramisu', 'MTR-RW14', 'KAT-1', 'bungkus', 25000, 2000, 2],
    ['R0146', 'Kripik Pisang Rica Pedas', 'MTR-RW14', 'KAT-1', 'bungkus', 25000, 2000, 2],
  ];

  const produk: Produk[] = seedProducts.map((s) => ({
    kode: s[0],
    nama: s[1],
    id_mitra: s[2],
    id_kategori: s[3],
    satuan: s[4],
    harga_jual: s[5],
    jasa_pkk_tipe: 'nominal',
    jasa_pkk_nilai: s[6],
    stok: s[7],
    stok_minimum: 2,
    foto_url: '',
    deskripsi: 'Produk UMKM warga binaan TP PKK Kelurahan Ampel, Surabaya.',
    tampil: 'TRUE',
    dibuat_pada: now,
  }));

  const stok_masuk: StokMasuk[] = seedProducts
    .filter((s) => s[7] > 0)
    .map((s, idx) => ({
      id: `SM-SEED-${idx + 1}`,
      tanggal: now,
      kode: s[0],
      id_mitra: s[2],
      jumlah: s[7],
      keterangan: 'Saldo stok awal migrasi pembukuan',
      dicatat_oleh: 'setup',
    }));

  return {
    pengaturan: {
      nama_toko: 'Toko PKK Kelurahan Ampel',
      logo_url: '',
      banner_url: '',
      alamat_toko: 'Balai Kelurahan Ampel, Kec. Semampir, Kota Surabaya',
      no_wa_toko: '081234567890',
      qris_payload: buildDemoStaticQris(),
      qris_gambar_url: '',
      qris_nama_merchant: 'TOKO PKK KELURAHAN AMPEL',
      kode_unik_qris: 'TRUE',
      batasi_surabaya: 'TRUE',
      biaya_antar: '5000',
      minimal_belanja_antar: '50000',
      jam_buka: '08:00',
      jam_tutup: '17:00',
      toko_buka: 'TRUE',
      warna_utama: '#0F766E',
      teks_banner: 'Jajanan, Sambal & Kerajinan Asli Warga Kelurahan Ampel',
      pengumuman: 'Pesan mudah dari rumah. Bisa ambil di Balai Kelurahan Ampel atau diantar khusus wilayah Surabaya.',
      nama_penandatangan: 'Ketua TP PKK Kelurahan Ampel',
      promo_produk_json: JSON.stringify({
        R0141: { harga_coret: 28000 },
        R0025: { harga_coret: 30000 },
      }),
    },
    menu: [
      { id_menu: 'beranda', label: 'Belanja', ikon: 'Store', peran: 'pelanggan', tampil: 'TRUE', urutan: 1 },
      { id_menu: 'pesanan_saya', label: 'Pesanan Saya', ikon: 'ClipboardList', peran: 'pelanggan', tampil: 'TRUE', urutan: 2 },
      { id_menu: 'lacak', label: 'Lacak Pesanan', ikon: 'Search', peran: 'pelanggan', tampil: 'TRUE', urutan: 3 },
      { id_menu: 'op_dashboard', label: 'Ringkasan', ikon: 'LayoutDashboard', peran: 'operator', tampil: 'TRUE', urutan: 1 },
      { id_menu: 'op_pesanan', label: 'Pesanan', ikon: 'ShoppingBag', peran: 'operator', tampil: 'TRUE', urutan: 2 },
      { id_menu: 'op_kasir', label: 'Kasir Toko', ikon: 'Calculator', peran: 'operator', tampil: 'TRUE', urutan: 3 },
      { id_menu: 'op_stok', label: 'Stok Barang', ikon: 'PackagePlus', peran: 'operator', tampil: 'TRUE', urutan: 4 },
      { id_menu: 'op_produk', label: 'Produk', ikon: 'Package', peran: 'operator', tampil: 'TRUE', urutan: 5 },
      { id_menu: 'op_mitra', label: 'Mitra UMKM', ikon: 'Users', peran: 'operator', tampil: 'TRUE', urutan: 6 },
      { id_menu: 'op_setoran', label: 'Setor Mitra', ikon: 'HandCoins', peran: 'operator', tampil: 'TRUE', urutan: 7 },
      { id_menu: 'op_kas', label: 'Buku Kas', ikon: 'Wallet', peran: 'operator', tampil: 'TRUE', urutan: 8 },
      { id_menu: 'op_inventaris', label: 'Inventaris Aset', ikon: 'Armchair', peran: 'operator', tampil: 'TRUE', urutan: 9 },
      { id_menu: 'op_laporan', label: 'Laporan', ikon: 'FileSpreadsheet', peran: 'operator', tampil: 'TRUE', urutan: 10 },
      { id_menu: 'sa_pengaturan', label: 'Tampilan & Toko', ikon: 'Settings', peran: 'superadmin', tampil: 'TRUE', urutan: 11 },
      { id_menu: 'sa_qris', label: 'QRIS Dinamis', ikon: 'QrCode', peran: 'superadmin', tampil: 'TRUE', urutan: 12 },
      { id_menu: 'sa_voucher', label: 'Promo & Voucher', ikon: 'TicketPercent', peran: 'superadmin', tampil: 'TRUE', urutan: 13 },
      { id_menu: 'sa_menu', label: 'Kelola Menu', ikon: 'Menu', peran: 'superadmin', tampil: 'TRUE', urutan: 14 },
      { id_menu: 'sa_pengguna', label: 'Pengguna', ikon: 'ShieldCheck', peran: 'superadmin', tampil: 'TRUE', urutan: 15 },
      { id_menu: 'sa_log', label: 'Log Aktivitas', ikon: 'History', peran: 'superadmin', tampil: 'TRUE', urutan: 16 },
    ],
    pengguna: [
      {
        id: 'USR-SUPERADMIN',
        username: 'superadmin',
        nama: 'Super Admin TP PKK Ampel',
        no_hp: '081234567890',
        peran: 'superadmin',
        password_hash: passwordHash,
        salt,
        aktif: 'TRUE',
        dibuat_pada: now,
        login_terakhir: '',
      },
    ],
    sesi: [],
    pelanggan: [],
    mitra: [
      { id_mitra: 'MTR-RW02', nama: 'UMKM Warga RW 02', no_hp: '', alamat_produksi: 'Kelurahan Ampel RW 02', rw: '02', kecamatan: 'Semampir', bank_ewallet: '', no_rekening: '', atas_nama: '', aktif: 'TRUE' },
      { id_mitra: 'MTR-RW04', nama: 'UMKM Warga RW 04', no_hp: '', alamat_produksi: 'Kelurahan Ampel RW 04', rw: '04', kecamatan: 'Semampir', bank_ewallet: '', no_rekening: '', atas_nama: '', aktif: 'TRUE' },
      { id_mitra: 'MTR-RW10', nama: 'Bu Tin (UMKM RW 10)', no_hp: '', alamat_produksi: 'Kelurahan Ampel RW 10', rw: '10', kecamatan: 'Semampir', bank_ewallet: '', no_rekening: '', atas_nama: '', aktif: 'TRUE' },
      { id_mitra: 'MTR-RW14', nama: 'UMKM Warga RW 14', no_hp: '', alamat_produksi: 'Kelurahan Ampel RW 14', rw: '14', kecamatan: 'Semampir', bank_ewallet: '', no_rekening: '', atas_nama: '', aktif: 'TRUE' },
    ],
    kategori: [
      { id: 'KAT-1', nama: 'Makanan Ringan', ikon: 'Cookie', urutan: 1, tampil: 'TRUE' },
      { id: 'KAT-2', nama: 'Kue', ikon: 'CakeSlice', urutan: 2, tampil: 'TRUE' },
      { id: 'KAT-3', nama: 'Minuman', ikon: 'Coffee', urutan: 3, tampil: 'TRUE' },
      { id: 'KAT-4', nama: 'Sambal & Bumbu', ikon: 'Flame', urutan: 4, tampil: 'TRUE' },
      { id: 'KAT-5', nama: 'Kerajinan & Suvenir', ikon: 'Gift', urutan: 5, tampil: 'TRUE' },
    ],
    produk,
    stok_masuk,
    stok_keluar_lain: [],
    pesanan: [],
    pesanan_detail: [],
    voucher: [
      {
        kode: 'AMPELBERKAH',
        nama_promo: 'Potongan Rp3.000 Belanja Min. Rp30.000',
        tipe: 'nominal',
        nilai: 3000,
        maks_potongan: 3000,
        minimal_belanja: 30000,
        kuota: 100,
        terpakai: 0,
        maks_per_pelanggan: 2,
        berlaku_mulai: '2026-01-01',
        berlaku_sampai: '2027-12-31',
        khusus_produk: '',
        aktif: 'TRUE',
        tampil_di_beranda: 'TRUE',
      },
      {
        kode: 'GRATISANTAR',
        nama_promo: 'Gratis Ongkos Antar Wilayah Surabaya',
        tipe: 'gratis_antar',
        nilai: 5000,
        maks_potongan: 5000,
        minimal_belanja: 25000,
        kuota: 50,
        terpakai: 0,
        maks_per_pelanggan: 3,
        berlaku_mulai: '2026-01-01',
        berlaku_sampai: '2027-12-31',
        khusus_produk: '',
        aktif: 'TRUE',
        tampil_di_beranda: 'TRUE',
      },
    ],
    pemakaian_voucher: [],
    setoran_mitra: [],
    kas: [],
    inventaris: [
      { id: 'INV-1', nama_aset: 'Etalase Kaca Display Toko', tanggal_beli: '2026-01-10', jumlah: 1, baik: 1, rusak_ringan: 0, rusak_berat: 0, harga: 1500000, keterangan: 'Aset milik TP PKK Kelurahan Ampel' },
      { id: 'INV-2', nama_aset: 'Rak Kayu Susun 4', tanggal_beli: '2026-01-10', jumlah: 2, baik: 2, rusak_ringan: 0, rusak_berat: 0, harga: 650000, keterangan: 'Rak pajangan produk UMKM' },
    ],
    log: [{ waktu: now, pengguna: 'setup', aksi: 'SETUP_SELESAI', detail: 'Inisialisasi database lokal Toko PKK Kelurahan Ampel.' }],
  };
}

async function loadDb(): Promise<LocalDatabase> {
  const raw = localStorage.getItem(DB_STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as LocalDatabase;
    } catch {
      // recreate
    }
  }
  const db = await createInitialDatabase();
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  return db;
}

function saveDb(db: LocalDatabase): void {
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
}

function computeFeePerUnit(p: Produk): number {
  const harga = Math.max(0, Number(p.harga_jual) || 0);
  const nilai = Math.max(0, Number(p.jasa_pkk_nilai) || 0);
  if (p.jasa_pkk_tipe === 'persen') return Math.round((harga * nilai) / 100);
  return Math.round(nilai);
}

function syncStocks(db: LocalDatabase): void {
  const statusMap: Record<string, string> = {};
  db.pesanan.forEach((p) => {
    statusMap[p.id_pesanan] = p.status;
  });
  db.produk.forEach((prod) => {
    const masuk = db.stok_masuk.filter((s) => s.kode === prod.kode).reduce((a, b) => a + Number(b.jumlah), 0);
    const terjual = db.pesanan_detail
      .filter((d) => d.kode === prod.kode && statusMap[d.id_pesanan] && statusMap[d.id_pesanan] !== 'Dibatalkan' && statusMap[d.id_pesanan] !== 'Kadaluarsa')
      .reduce((a, b) => a + Number(b.qty), 0);
    const keluar = db.stok_keluar_lain.filter((k) => k.kode === prod.kode).reduce((a, b) => a + Number(b.jumlah), 0);
    prod.stok = masuk - terjual - keluar;
  });
}

function appendKas(db: LocalDatabase, uraian: string, kategori: KasEntry['kategori'], debet: number, kredit: number, ref: string, dicatatOleh: string): number {
  const lastSaldo = db.kas.length > 0 ? Number(db.kas[db.kas.length - 1].saldo) : 0;
  const d = Math.round(debet || 0);
  const k = Math.round(kredit || 0);
  const saldo = lastSaldo + d - k;
  db.kas.push({
    id: `KAS-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
    tanggal: new Date().toISOString(),
    uraian,
    kategori,
    debet: d,
    kredit: k,
    saldo,
    ref,
    dicatat_oleh: dicatatOleh,
  });
  return saldo;
}

function recordOrderKas(db: LocalDatabase, order: Pesanan, details: PesananDetail[], actor: string): void {
  const totalJasa = details.reduce((s, d) => s + d.jasa_pkk_total, 0);
  if (totalJasa > 0) {
    appendKas(db, `Jasa PKK Pesanan ${order.id_pesanan}`, 'jasa_pkk', totalJasa, 0, order.id_pesanan, actor);
  }
  if (order.biaya_antar > 0) {
    appendKas(db, `Ongkos Antar ${order.id_pesanan}`, 'ongkir', order.biaya_antar, 0, order.id_pesanan, actor);
  }
  if (order.diskon > 0) {
    appendKas(db, `Subsidi Voucher ${order.kode_voucher} (${order.id_pesanan})`, 'subsidi_voucher', 0, order.diskon, order.id_pesanan, actor);
  }
  const matchUnik = String(order.catatan || '').match(/Kode unik QRIS:\s*Rp(\d+)/);
  if (matchUnik && Number(matchUnik[1]) > 0) {
    appendKas(db, `Kode Unik QRIS ${order.id_pesanan}`, 'lainnya', Number(matchUnik[1]), 0, order.id_pesanan, actor);
  }
}

function evaluateVoucherLocal(
  db: LocalDatabase,
  kodeRaw: string,
  noHp: string,
  subtotal: number,
  itemSubtotals: Record<string, number>,
  metodeAmbil: string,
  biayaAntar: number
) {
  const kode = String(kodeRaw || '').trim().toUpperCase();
  if (!kode) return { diskon: 0, voucher: null as Voucher | null, ongkirGratis: false };
  const v = db.voucher.find((x) => x.kode.toUpperCase() === kode);
  if (!v) throw new Error(`Kode promo "${kode}" tidak ditemukan.`);
  if (v.aktif !== 'TRUE') throw new Error('Voucher promo sudah tidak aktif.');
  const now = Date.now();
  if (v.berlaku_mulai && now < new Date(v.berlaku_mulai).getTime()) throw new Error('Voucher promo belum berlaku.');
  if (v.berlaku_sampai && now > new Date(v.berlaku_sampai + 'T23:59:59').getTime()) throw new Error('Masa berlaku voucher sudah habis.');
  if (v.kuota > 0 && v.terpakai >= v.kuota) throw new Error('Kuota voucher promo sudah habis.');
  if (subtotal < v.minimal_belanja) {
    throw new Error(`Belanja minimal Rp${v.minimal_belanja.toLocaleString('id-ID')} untuk memakai voucher ini.`);
  }
  if (v.maks_per_pelanggan > 0 && noHp) {
    const norm = normalizeIndoPhone(noHp);
    const used = db.pemakaian_voucher.filter((p) => p.kode.toUpperCase() === kode && normalizeIndoPhone(p.no_hp) === norm).length;
    if (used >= v.maks_per_pelanggan) throw new Error('Batas pemakaian voucher untuk nomor WhatsApp ini sudah tercapai.');
  }
  let eligibleSubtotal = subtotal;
  if (v.khusus_produk && v.khusus_produk.trim()) {
    const allowed = v.khusus_produk.split(',').map((s) => s.trim());
    eligibleSubtotal = Object.entries(itemSubtotals)
      .filter(([k]) => allowed.includes(k))
      .reduce((s, [, val]) => s + val, 0);
    if (eligibleSubtotal <= 0) throw new Error('Voucher ini hanya berlaku untuk produk tertentu.');
  }
  let diskon = 0;
  let ongkirGratis = false;
  if (v.tipe === 'persen') {
    diskon = Math.round((eligibleSubtotal * v.nilai) / 100);
    if (v.maks_potongan > 0 && diskon > v.maks_potongan) diskon = v.maks_potongan;
  } else if (v.tipe === 'nominal') {
    diskon = Math.round(v.nilai);
  } else if (v.tipe === 'gratis_antar') {
    if (metodeAmbil !== 'diantar') throw new Error('Voucher gratis ongkir hanya berlaku untuk pengantaran.');
    diskon = Math.round(biayaAntar);
    ongkirGratis = true;
  }
  if (!ongkirGratis && diskon > subtotal) diskon = subtotal;
  return { diskon, voucher: v, ongkirGratis };
}

function requireSessionLocal(db: LocalDatabase, token: string): SessionUser {
  if (!token) throw new Error('Sesi tidak ditemukan. Silakan masuk kembali.');
  const ses = db.sesi.find((s) => s.token === token);
  if (!ses) throw new Error('Sesi tidak valid. Silakan masuk kembali.');
  if (new Date(ses.kadaluarsa).getTime() < Date.now()) throw new Error('Sesi telah berakhir (12 jam). Silakan masuk kembali.');
  const user = db.pengguna.find((u) => u.id === ses.id_pengguna);
  if (!user || user.aktif !== 'TRUE') throw new Error('Akun pengguna tidak aktif.');
  return {
    token: ses.token,
    id_pengguna: user.id,
    username: user.username,
    nama: user.nama,
    peran: user.peran,
    wajib_ganti_password: !user.login_terakhir,
    kadaluarsa: ses.kadaluarsa,
  };
}

export async function runLocalAction<T = unknown>(action: string, token: string, data: Record<string, unknown> = {}): Promise<T> {
  const db = await loadDb();

  // Auto expire orders > 2 jam
  const twoHours = 2 * 60 * 60 * 1000;
  let expiredChanged = false;
  db.pesanan.forEach((o) => {
    if (o.status === 'Menunggu Pembayaran' && Date.now() - new Date(o.tanggal).getTime() > twoHours) {
      o.status = 'Kadaluarsa';
      expiredChanged = true;
    }
  });
  if (expiredChanged) {
    syncStocks(db);
    saveDb(db);
  }

  if (action === 'get_public_data') {
    const now = Date.now();
    const res: PublicDataResponse = {
      pengaturan: db.pengaturan,
      kategori: db.kategori.filter((k) => k.tampil === 'TRUE').sort((a, b) => a.urutan - b.urutan),
      produk: db.produk
        .filter((p) => p.tampil === 'TRUE')
        .map((p) => ({
          kode: p.kode,
          nama: p.nama,
          id_mitra: p.id_mitra,
          id_kategori: p.id_kategori,
          satuan: p.satuan,
          harga_jual: p.harga_jual,
          stok: p.stok,
          foto_url: p.foto_url,
          deskripsi: p.deskripsi,
          tampil: p.tampil,
        })),
      voucher: db.voucher.filter((v) => {
        if (v.aktif !== 'TRUE' || v.tampil_di_beranda !== 'TRUE') return false;
        if (v.kuota > 0 && v.terpakai >= v.kuota) return false;
        const start = v.berlaku_mulai ? new Date(v.berlaku_mulai).getTime() : 0;
        const end = v.berlaku_sampai ? new Date(v.berlaku_sampai + 'T23:59:59').getTime() : Infinity;
        return now >= start && now <= end;
      }),
      menu: db.menu.filter((m) => m.peran === 'pelanggan' && m.tampil === 'TRUE').sort((a, b) => a.urutan - b.urutan),
    };
    return res as T;
  }

  if (action === 'cek_voucher') {
    const items = (data.items as Array<{ kode: string; qty: number }>) || [];
    const metodeAmbil = String(data.metode_ambil || 'ambil_di_toko');
    let subtotal = 0;
    const itemMap: Record<string, number> = {};
    items.forEach((it) => {
      const p = db.produk.find((x) => x.kode === it.kode);
      if (!p) return;
      const q = Math.max(1, Math.floor(Number(it.qty) || 1));
      const sub = q * p.harga_jual;
      subtotal += sub;
      itemMap[it.kode] = (itemMap[it.kode] || 0) + sub;
    });
    let biayaAntar = 0;
    if (metodeAmbil === 'diantar') {
      const minFree = Number(db.pengaturan.minimal_belanja_antar) || 0;
      const ongkir = Number(db.pengaturan.biaya_antar) || 0;
      biayaAntar = minFree > 0 && subtotal >= minFree ? 0 : ongkir;
    }
    const evalRes = evaluateVoucherLocal(db, String(data.kode_voucher || ''), String(data.no_hp || ''), subtotal, itemMap, metodeAmbil, biayaAntar);
    return {
      kode: evalRes.voucher?.kode,
      nama_promo: evalRes.voucher?.nama_promo,
      tipe: evalRes.voucher?.tipe,
      diskon: evalRes.diskon,
      ongkir_gratis: evalRes.ongkirGratis,
    } as T;
  }

  if (action === 'buat_pesanan') {
    if (db.pengaturan.toko_buka === 'FALSE') throw new Error('Mohon maaf, toko sedang tutup sementara.');
    const nama = String(data.nama || '').trim();
    if (!nama) throw new Error('Nama lengkap wajib diisi.');
    if (!isValidIndoPhone(String(data.no_hp || ''))) {
      throw new Error('Nomor WhatsApp harus format Indonesia yang valid (diawali 08, 10–14 digit).');
    }
    const noHp = normalizeIndoPhone(String(data.no_hp));
    const metodeAmbil = String(data.metode_ambil || 'ambil_di_toko') as 'ambil_di_toko' | 'diantar';
    const kecamatan = String(data.kecamatan || '').trim();
    const kelurahan = String(data.kelurahan || '').trim();
    const alamatDetail = String(data.alamat || '').trim();
    const rtRw = String(data.rt_rw || '').trim();

    if (db.pengaturan.batasi_surabaya === 'TRUE' && !SURABAYA_KECAMATAN.includes(kecamatan)) {
      throw new Error('Mohon maaf, layanan saat ini khusus warga Kota Surabaya (pilih salah satu dari 31 kecamatan Surabaya).');
    }
    if (metodeAmbil === 'diantar' && (!alamatDetail || !kelurahan)) {
      throw new Error('Kelurahan dan alamat lengkap wajib diisi untuk pengantaran.');
    }

    const unpaid = db.pesanan.filter((o) => normalizeIndoPhone(o.no_hp) === noHp && (o.status === 'Menunggu Pembayaran' || o.status === 'Menunggu Verifikasi')).length;
    if (unpaid >= 5) {
      throw new Error('Batas maksimal 5 pesanan belum dibayar untuk nomor WhatsApp ini.');
    }

    const reqItems = (data.items as Array<{ kode: string; qty: number }>) || [];
    if (!reqItems.length) throw new Error('Keranjang belanja masih kosong.');

    let subtotalPesanan = 0;
    const itemMap: Record<string, number> = {};
    const details: Omit<PesananDetail, 'id_pesanan' | 'status_setor' | 'id_setoran'>[] = [];

    for (const it of reqItems) {
      const qty = Math.floor(Number(it.qty) || 0);
      if (qty < 1) throw new Error('Jumlah barang minimal 1.');
      const prod = db.produk.find((p) => p.kode === it.kode && p.tampil === 'TRUE');
      if (!prod) throw new Error(`Produk ${it.kode} tidak tersedia.`);
      if (prod.stok < qty) throw new Error(`Stok "${prod.nama}" tidak mencukupi (tersisa ${prod.stok}).`);
      const jasaUnit = computeFeePerUnit(prod);
      const sub = qty * prod.harga_jual;
      const jasaTotal = qty * jasaUnit;
      subtotalPesanan += sub;
      itemMap[prod.kode] = (itemMap[prod.kode] || 0) + sub;
      details.push({
        kode: prod.kode,
        nama: prod.nama,
        id_mitra: prod.id_mitra,
        qty,
        harga_jual: prod.harga_jual,
        jasa_pkk_per_unit: jasaUnit,
        subtotal: sub,
        jasa_pkk_total: jasaTotal,
        hak_mitra: sub - jasaTotal,
      });
    }

    let biayaAntar = 0;
    if (metodeAmbil === 'diantar') {
      const minFree = Number(db.pengaturan.minimal_belanja_antar) || 0;
      const ongkir = Number(db.pengaturan.biaya_antar) || 0;
      biayaAntar = minFree > 0 && subtotalPesanan >= minFree ? 0 : ongkir;
    }

    let diskon = 0;
    const kodeVoucher = String(data.kode_voucher || '').trim().toUpperCase();
    let voucherUsed: Voucher | null = null;
    if (kodeVoucher) {
      const vRes = evaluateVoucherLocal(db, kodeVoucher, noHp, subtotalPesanan, itemMap, metodeAmbil, biayaAntar);
      diskon = vRes.diskon;
      voucherUsed = vRes.voucher;
      if (vRes.ongkirGratis) {
        biayaAntar = 0;
        diskon = 0;
      }
    }

    const metodeBayar = String(data.metode_bayar || 'qris') === 'tunai' ? 'tunai' : 'qris';
    const kodeUnik = metodeBayar === 'qris' && db.pengaturan.kode_unik_qris === 'TRUE' ? Math.floor(Math.random() * 99) + 1 : 0;
    const totalBayar = Math.max(0, subtotalPesanan - diskon + biayaAntar + kodeUnik);

    let pel = db.pelanggan.find((p) => normalizeIndoPhone(p.no_hp) === noHp);
    if (!pel) {
      pel = {
        id: `PLG-${Date.now()}`,
        nama,
        no_hp: noHp,
        kecamatan,
        kelurahan,
        alamat: alamatDetail,
        rt_rw: rtRw,
        dibuat_pada: new Date().toISOString(),
        total_belanja: 0,
      };
      db.pelanggan.push(pel);
    } else {
      pel.nama = nama;
      pel.kecamatan = kecamatan;
      pel.kelurahan = kelurahan;
      pel.alamat = alamatDetail;
      pel.rt_rw = rtRw;
    }

    const randHex = randomStr(6).toUpperCase();
    const idPesanan = `AMP-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${randHex}`;
    const alamatGabung = [alamatDetail, rtRw ? `RT/RW ${rtRw}` : '', kelurahan, kecamatan].filter(Boolean).join(', ');
    let catatan = String(data.catatan || '').trim();
    if (kodeUnik > 0) catatan = `${catatan ? catatan + ' | ' : ''}Kode unik QRIS: Rp${kodeUnik}`;

    db.pesanan.push({
      id_pesanan: idPesanan,
      tanggal: new Date().toISOString(),
      id_pelanggan: pel.id,
      nama,
      no_hp: noHp,
      alamat: alamatGabung || 'Ambil di Toko PKK Kelurahan Ampel',
      metode_ambil: metodeAmbil,
      subtotal: subtotalPesanan,
      kode_voucher: kodeVoucher,
      diskon,
      biaya_antar: biayaAntar,
      total_bayar: totalBayar,
      metode_bayar: metodeBayar,
      status: 'Menunggu Pembayaran',
      bukti_bayar_url: '',
      diverifikasi_oleh: '',
      catatan,
    });

    details.forEach((dl) => {
      db.pesanan_detail.push({
        id_pesanan: idPesanan,
        ...dl,
        status_setor: 'belum',
        id_setoran: '',
      });
    });

    if (voucherUsed) {
      voucherUsed.terpakai += 1;
      db.pemakaian_voucher.push({
        kode: voucherUsed.kode,
        id_pesanan: idPesanan,
        no_hp: noHp,
        potongan: voucherUsed.tipe === 'gratis_antar' ? Number(db.pengaturan.biaya_antar) || 0 : diskon,
        tanggal: new Date().toISOString(),
      });
    }

    syncStocks(db);
    saveDb(db);
    return {
      id_pesanan: idPesanan,
      total_bayar: totalBayar,
      kode_unik: kodeUnik,
      status: 'Menunggu Pembayaran',
      metode_bayar: metodeBayar,
    } as T;
  }

  if (action === 'unggah_bukti_bayar') {
    const order = db.pesanan.find((o) => o.id_pesanan === data.id_pesanan);
    if (!order) throw new Error('Pesanan tidak ditemukan.');
    if (order.status === 'Dibatalkan' || order.status === 'Kadaluarsa') throw new Error('Pesanan sudah dibatalkan/kadaluarsa.');
    if (data.gambar_base64) {
      order.bukti_bayar_url = String(data.gambar_base64);
    }
    if (order.status === 'Menunggu Pembayaran') order.status = 'Menunggu Verifikasi';
    saveDb(db);
    return { id_pesanan: order.id_pesanan, status: order.status, bukti_bayar_url: order.bukti_bayar_url } as T;
  }

  if (action === 'lacak_pesanan') {
    const idPesanan = String(data.id_pesanan || '').trim();
    const order = db.pesanan.find((o) => o.id_pesanan.toUpperCase() === idPesanan.toUpperCase());
    if (!order) throw new Error(`Nomor pesanan "${idPesanan}" tidak ditemukan.`);
    const detail = db.pesanan_detail.filter((d) => d.id_pesanan === order.id_pesanan);
    return { pesanan: order, detail } as T;
  }

  if (action === 'pesanan_saya') {
    if (!isValidIndoPhone(String(data.no_hp || ''))) {
      throw new Error('Masukkan nomor WhatsApp Indonesia yang valid (diawali 08).');
    }
    const noHp = normalizeIndoPhone(String(data.no_hp));
    const orders = db.pesanan
      .filter((o) => normalizeIndoPhone(o.no_hp) === noHp)
      .sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime());
    return orders.map((o) => ({
      pesanan: o,
      detail: db.pesanan_detail.filter((d) => d.id_pesanan === o.id_pesanan),
    })) as T;
  }

  if (action === 'demo_login') {
    const requestedRole = String(data.peran || 'superadmin') === 'operator' ? 'operator' : 'superadmin';
    const demoUserId = requestedRole === 'operator' ? 'USR-DEMO-OPERATOR' : 'USR-SUPERADMIN';
    let user = db.pengguna.find((u) => u.id === demoUserId);
    if (!user && requestedRole === 'operator') {
      user = {
        id: 'USR-DEMO-OPERATOR',
        username: 'kasir_demo',
        nama: 'Kasir Demo (Operator)',
        no_hp: '081234567890',
        peran: 'operator',
        password_hash: '',
        salt: '',
        aktif: 'TRUE',
        dibuat_pada: new Date().toISOString(),
        login_terakhir: new Date().toISOString(),
      };
      db.pengguna.push(user);
    }
    if (!user) {
      user = db.pengguna[0];
    }
    const newToken = `DEMO-${randomStr(36)}`;
    const kadaluarsa = new Date(Date.now() + 12 * 3600 * 1000).toISOString();
    db.sesi.push({ token: newToken, id_pengguna: user.id, peran: user.peran, kadaluarsa });
    saveDb(db);
    return {
      token: newToken,
      id_pengguna: user.id,
      username: user.username,
      nama: requestedRole === 'superadmin' ? `${user.nama} (Demo)` : user.nama,
      peran: user.peran,
      wajib_ganti_password: false,
      kadaluarsa,
    } as T;
  }

  if (action === 'login') {
    const username = String(data.username || '').trim().toLowerCase();
    const password = String(data.password || '');
    const user = db.pengguna.find((u) => u.username.toLowerCase() === username);
    if (!user) throw new Error('Username atau kata sandi salah.');
    if (user.aktif !== 'TRUE') throw new Error('Akun dinonaktifkan oleh Super Admin.');
    const hash = await sha256Hex(`${user.salt}:${password}`);
    if (hash !== user.password_hash) throw new Error('Username atau kata sandi salah.');
    const newToken = randomStr(40);
    const kadaluarsa = new Date(Date.now() + 12 * 3600 * 1000).toISOString();
    db.sesi.push({ token: newToken, id_pengguna: user.id, peran: user.peran, kadaluarsa });
    const firstLogin = !user.login_terakhir;
    if (!firstLogin) user.login_terakhir = new Date().toISOString();
    db.log.push({ waktu: new Date().toISOString(), pengguna: user.username, aksi: 'LOGIN', detail: `Masuk sebagai ${user.peran}` });
    saveDb(db);
    return {
      token: newToken,
      id_pengguna: user.id,
      username: user.username,
      nama: user.nama,
      peran: user.peran,
      wajib_ganti_password: firstLogin,
      kadaluarsa,
    } as T;
  }

  const session = requireSessionLocal(db, token);

  if (action === 'logout') {
    db.sesi = db.sesi.filter((s) => s.token !== token);
    saveDb(db);
    return { logged_out: true } as T;
  }

  if (action === 'cek_sesi') {
    return session as T;
  }

  if (action === 'ganti_password_pertama') {
    const pwd = String(data.password_baru || '');
    if (pwd.length < 6) throw new Error('Kata sandi baru minimal 6 karakter.');
    const user = db.pengguna.find((u) => u.id === session.id_pengguna);
    if (!user) throw new Error('Pengguna tidak ditemukan.');
    const salt = randomStr(16);
    user.salt = salt;
    user.password_hash = await sha256Hex(`${salt}:${pwd}`);
    user.login_terakhir = new Date().toISOString();
    db.log.push({ waktu: new Date().toISOString(), pengguna: user.username, aksi: 'GANTI_PASSWORD', detail: 'Ganti kata sandi login pertama' });
    saveDb(db);
    return { updated: true } as T;
  }

  if (action === 'get_admin_data') {
    const res: AdminDataResponse = {
      pengaturan: db.pengaturan,
      menu: db.menu,
      mitra: db.mitra,
      kategori: db.kategori,
      produk: db.produk,
      stok_masuk: db.stok_masuk,
      stok_keluar_lain: db.stok_keluar_lain,
      pesanan: db.pesanan,
      pesanan_detail: db.pesanan_detail,
      voucher: db.voucher,
      pemakaian_voucher: db.pemakaian_voucher,
      setoran_mitra: db.setoran_mitra,
      kas: db.kas,
      inventaris: db.inventaris,
      pelanggan: db.pelanggan,
    };
    if (session.peran === 'superadmin') {
      res.pengguna = db.pengguna.map(({ password_hash: _p, salt: _s, ...rest }) => rest);
      res.log = [...db.log].reverse().slice(0, 200);
    }
    return res as T;
  }

  if (action === 'verifikasi_bayar') {
    const order = db.pesanan.find((o) => o.id_pesanan === data.id_pesanan);
    if (!order) throw new Error('Pesanan tidak ditemukan.');
    if (order.status !== 'Menunggu Pembayaran' && order.status !== 'Menunggu Verifikasi') {
      throw new Error(`Pesanan sudah berstatus ${order.status}.`);
    }
    order.status = 'Dibayar';
    order.diverifikasi_oleh = session.username;
    const details = db.pesanan_detail.filter((d) => d.id_pesanan === order.id_pesanan);
    recordOrderKas(db, order, details, session.username);
    const pel = db.pelanggan.find((p) => p.id === order.id_pelanggan);
    if (pel) pel.total_belanja += order.total_bayar;
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'VERIFIKASI_BAYAR', detail: order.id_pesanan });
    saveDb(db);
    return { id_pesanan: order.id_pesanan, status: order.status } as T;
  }

  if (action === 'ubah_status_pesanan') {
    const order = db.pesanan.find((o) => o.id_pesanan === data.id_pesanan);
    if (!order) throw new Error('Pesanan tidak ditemukan.');
    order.status = String(data.status) as Pesanan['status'];
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'UBAH_STATUS', detail: `${order.id_pesanan} -> ${order.status}` });
    saveDb(db);
    return { id_pesanan: order.id_pesanan, status: order.status } as T;
  }

  if (action === 'batalkan_pesanan') {
    const order = db.pesanan.find((o) => o.id_pesanan === data.id_pesanan);
    if (!order) throw new Error('Pesanan tidak ditemukan.');
    if (order.status === 'Selesai') throw new Error('Pesanan selesai tidak dapat dibatalkan.');
    order.status = 'Dibatalkan';
    syncStocks(db);
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'BATALKAN_PESANAN', detail: order.id_pesanan });
    saveDb(db);
    return { id_pesanan: order.id_pesanan, status: order.status } as T;
  }

  if (action === 'pos_kasir') {
    const items = (data.items as Array<{ kode: string; qty: number }>) || [];
    if (!items.length) throw new Error('Pilih minimal 1 produk.');
    const nama = String(data.nama || 'Pembeli Langsung (Toko)');
    const noHp = data.no_hp ? normalizeIndoPhone(String(data.no_hp)) : '08000000000';
    const metodeBayar = String(data.metode_bayar || 'tunai') === 'qris' ? 'qris' : 'tunai';

    let subtotal = 0;
    const details: PesananDetail[] = [];
    const idPesanan = `POS-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(Math.random() * 900 + 100)}`;

    for (const it of items) {
      const prod = db.produk.find((p) => p.kode === it.kode);
      const qty = Math.floor(Number(it.qty) || 0);
      if (!prod || qty < 1) throw new Error('Item kasir tidak valid.');
      if (prod.stok < qty) throw new Error(`Stok "${prod.nama}" tidak cukup.`);
      const jasaUnit = computeFeePerUnit(prod);
      const sub = qty * prod.harga_jual;
      const jasaTotal = qty * jasaUnit;
      subtotal += sub;
      details.push({
        id_pesanan: idPesanan,
        kode: prod.kode,
        nama: prod.nama,
        id_mitra: prod.id_mitra,
        qty,
        harga_jual: prod.harga_jual,
        jasa_pkk_per_unit: jasaUnit,
        subtotal: sub,
        jasa_pkk_total: jasaTotal,
        hak_mitra: sub - jasaTotal,
        status_setor: 'belum',
        id_setoran: '',
      });
    }

    const order: Pesanan = {
      id_pesanan: idPesanan,
      tanggal: new Date().toISOString(),
      id_pelanggan: 'POS',
      nama,
      no_hp: noHp,
      alamat: 'Transaksi Kasir Toko',
      metode_ambil: 'ambil_di_toko',
      subtotal,
      kode_voucher: '',
      diskon: 0,
      biaya_antar: 0,
      total_bayar: subtotal,
      metode_bayar: metodeBayar,
      status: 'Selesai',
      bukti_bayar_url: '',
      diverifikasi_oleh: session.username,
      catatan: 'Kasir POS',
    };
    db.pesanan.push(order);
    db.pesanan_detail.push(...details);
    recordOrderKas(db, order, details, session.username);
    syncStocks(db);
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'POS_KASIR', detail: `${idPesanan} Rp${subtotal}` });
    saveDb(db);
    return { id_pesanan: idPesanan, total_bayar: subtotal } as T;
  }

  if (action === 'tambah_stok_masuk') {
    const kode = String(data.kode || '');
    const jumlah = Math.floor(Number(data.jumlah) || 0);
    const prod = db.produk.find((p) => p.kode === kode);
    if (!prod || jumlah < 1) throw new Error('Produk dan jumlah masuk wajib diisi.');
    db.stok_masuk.push({
      id: `SM-${Date.now()}`,
      tanggal: new Date().toISOString(),
      kode,
      id_mitra: prod.id_mitra,
      jumlah,
      keterangan: String(data.keterangan || 'Titipan baru'),
      dicatat_oleh: session.username,
    });
    syncStocks(db);
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'STOK_MASUK', detail: `${kode} +${jumlah}` });
    saveDb(db);
    return { ok: true } as T;
  }

  if (action === 'tambah_stok_keluar') {
    const kode = String(data.kode || '');
    const jumlah = Math.floor(Number(data.jumlah) || 0);
    if (!kode || jumlah < 1) throw new Error('Produk dan jumlah keluar wajib diisi.');
    db.stok_keluar_lain.push({
      id: `SK-${Date.now()}`,
      tanggal: new Date().toISOString(),
      kode,
      jumlah,
      alasan: (data.alasan as StokKeluarLain['alasan']) || 'koreksi',
      keterangan: String(data.keterangan || ''),
      dicatat_oleh: session.username,
    });
    syncStocks(db);
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'STOK_KELUAR_LAIN', detail: `${kode} -${jumlah}` });
    saveDb(db);
    return { ok: true } as T;
  }

  if (action === 'simpan_produk') {
    const kode = String(data.kode || '').trim().toUpperCase();
    const nama = String(data.nama || '').trim();
    if (!kode || !nama) throw new Error('Kode dan nama produk wajib diisi.');
    const existing = db.produk.find((p) => p.kode.toUpperCase() === kode);
    const fotoUrl = data.gambar_base64
      ? String(data.gambar_base64)
      : data.foto_url !== undefined
        ? String(data.foto_url)
        : existing?.foto_url || '';
    const obj: Produk = {
      kode,
      nama,
      id_mitra: String(data.id_mitra || ''),
      id_kategori: String(data.id_kategori || 'KAT-1'),
      satuan: String(data.satuan || 'pcs'),
      harga_jual: Math.max(0, Number(data.harga_jual) || 0),
      jasa_pkk_tipe: (data.jasa_pkk_tipe as 'nominal' | 'persen') || 'nominal',
      jasa_pkk_nilai: Math.max(0, Number(data.jasa_pkk_nilai) || 0),
      stok: existing ? existing.stok : Number(data.stok_awal) || 0,
      stok_minimum: Math.max(0, Number(data.stok_minimum) || 2),
      foto_url: fotoUrl,
      deskripsi: String(data.deskripsi || ''),
      tampil: data.tampil === 'FALSE' ? 'FALSE' : 'TRUE',
      dibuat_pada: existing?.dibuat_pada || new Date().toISOString(),
    };
    if (existing) {
      Object.assign(existing, obj);
      db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'EDIT_PRODUK', detail: `${kode} ${nama}` });
    } else {
      db.produk.push(obj);
      if ((Number(data.stok_awal) || 0) > 0) {
        db.stok_masuk.push({
          id: `SM-${Date.now()}`,
          tanggal: new Date().toISOString(),
          kode,
          id_mitra: obj.id_mitra,
          jumlah: Number(data.stok_awal),
          keterangan: 'Stok awal produk baru',
          dicatat_oleh: session.username,
        });
      }
      db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'TAMBAH_PRODUK', detail: `${kode} ${nama}` });
    }
    syncStocks(db);
    saveDb(db);
    return obj as T;
  }

  if (action === 'simpan_mitra') {
    const idMitra = String(data.id_mitra || `MTR-${Date.now()}`);
    const nama = String(data.nama || '').trim();
    if (!nama) throw new Error('Nama Mitra wajib diisi.');
    const existing = db.mitra.find((m) => m.id_mitra === idMitra);
    const obj: Mitra = {
      id_mitra: idMitra,
      nama,
      no_hp: String(data.no_hp || ''),
      alamat_produksi: String(data.alamat_produksi || ''),
      rw: String(data.rw || ''),
      kecamatan: String(data.kecamatan || 'Semampir'),
      bank_ewallet: String(data.bank_ewallet || ''),
      no_rekening: String(data.no_rekening || ''),
      atas_nama: String(data.atas_nama || ''),
      aktif: data.aktif === 'FALSE' ? 'FALSE' : 'TRUE',
    };
    if (existing) Object.assign(existing, obj);
    else db.mitra.push(obj);
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'SIMPAN_MITRA', detail: `${idMitra} ${nama}` });
    saveDb(db);
    return obj as T;
  }

  if (action === 'catat_setoran_mitra') {
    const idMitra = String(data.id_mitra || '');
    const selesaiSet = new Set(db.pesanan.filter((p) => p.status === 'Selesai').map((p) => p.id_pesanan));
    const targetRows = db.pesanan_detail.filter((d) => d.id_mitra === idMitra && d.status_setor === 'belum' && selesaiSet.has(d.id_pesanan));
    if (!targetRows.length) throw new Error('Tidak ada tagihan hak mitra yang siap disetor.');
    const totalPenjualan = targetRows.reduce((s, d) => s + d.subtotal, 0);
    const totalJasa = targetRows.reduce((s, d) => s + d.jasa_pkk_total, 0);
    const totalDibayar = targetRows.reduce((s, d) => s + d.hak_mitra, 0);
    const idSetoran = `STR-${Date.now()}`;
    db.setoran_mitra.push({
      id_setoran: idSetoran,
      tanggal: new Date().toISOString(),
      id_mitra: idMitra,
      periode_dari: String(data.periode_dari || ''),
      periode_sampai: String(data.periode_sampai || ''),
      total_penjualan: totalPenjualan,
      total_jasa_pkk: totalJasa,
      total_dibayar: totalDibayar,
      metode: String(data.metode || 'Transfer Bank/E-Wallet'),
      bukti_url: data.gambar_base64 ? String(data.gambar_base64) : String(data.bukti_url || ''),
      dicatat_oleh: session.username,
    });
    targetRows.forEach((d) => {
      d.status_setor = 'sudah';
      d.id_setoran = idSetoran;
    });
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'SETOR_MITRA', detail: `${idSetoran} Rp${totalDibayar}` });
    saveDb(db);
    return { id_setoran: idSetoran, total_dibayar: totalDibayar } as T;
  }

  if (action === 'tambah_kas_operasional') {
    const uraian = String(data.uraian || '').trim();
    const nominal = Math.round(Number(data.nominal) || 0);
    const jenis = String(data.jenis || 'kredit');
    const kategori = (data.kategori as KasEntry['kategori']) || 'operasional';
    if (!uraian || nominal < 1) throw new Error('Uraian dan nominal wajib diisi.');
    const saldo = appendKas(db, uraian, kategori, jenis === 'debet' ? nominal : 0, jenis === 'kredit' ? nominal : 0, String(data.ref || ''), session.username);
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'KAS_MANUAL', detail: `${uraian} Rp${nominal}` });
    saveDb(db);
    return { saldo } as T;
  }

  if (action === 'simpan_inventaris') {
    const id = String(data.id || `INV-${Date.now()}`);
    const nama = String(data.nama_aset || '').trim();
    if (!nama) throw new Error('Nama aset toko wajib diisi.');
    const existing = db.inventaris.find((x) => x.id === id);
    const obj: Inventaris = {
      id,
      nama_aset: nama,
      tanggal_beli: String(data.tanggal_beli || ''),
      jumlah: Math.max(0, Number(data.jumlah) || 0),
      baik: Math.max(0, Number(data.baik) || 0),
      rusak_ringan: Math.max(0, Number(data.rusak_ringan) || 0),
      rusak_berat: Math.max(0, Number(data.rusak_berat) || 0),
      harga: Math.max(0, Number(data.harga) || 0),
      keterangan: String(data.keterangan || ''),
    };
    if (existing) Object.assign(existing, obj);
    else db.inventaris.push(obj);
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'INVENTARIS', detail: `${id} ${nama}` });
    saveDb(db);
    return obj as T;
  }

  if (action === 'unggah_gambar') {
    return { url: String(data.gambar_base64 || '') } as T;
  }

  if (action === 'daftar_gambar_drive') {
    const items: Array<{ id: string; name: string; url: string; updatedAt: string }> = [
      { id: 'demo-hero', name: 'banner_toko_ampel.jpg', url: HERO_IMAGE_PATH, updatedAt: new Date().toISOString() },
    ];
    const seen = new Set<string>([HERO_IMAGE_PATH]);
    db.produk.forEach((p) => {
      const url = resolveProductImage(p.kode, p.foto_url, p.id_kategori);
      if (url && !seen.has(url)) {
        seen.add(url);
        items.push({
          id: `demo-${p.kode}`,
          name: `${p.kode}_${p.nama.toLowerCase().replace(/\s+/g, '_')}.jpg`,
          url,
          updatedAt: p.dibuat_pada || new Date().toISOString(),
        });
      }
    });
    return items as T;
  }

  if (session.peran !== 'superadmin') {
    throw new Error('Akses ditolak. Fitur ini khusus Super Admin.');
  }

  if (action === 'simpan_pengaturan') {
    if (data.logo_base64) {
      db.pengaturan.logo_url = String(data.logo_base64);
    }
    if (data.banner_base64) {
      db.pengaturan.banner_url = String(data.banner_base64);
    }
    Object.entries(data).forEach(([k, v]) => {
      if (k !== 'logo_base64' && k !== 'banner_base64' && v !== undefined && v !== null) {
        db.pengaturan[k] = String(v);
      }
    });
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'PENGATURAN', detail: 'Memperbarui pengaturan toko' });
    saveDb(db);
    return db.pengaturan as T;
  }

  if (action === 'simpan_menu') {
    db.menu = (data.menus as MenuItem[]) || db.menu;
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'KELOLA_MENU', detail: 'Memperbarui menu' });
    saveDb(db);
    return db.menu as T;
  }

  if (action === 'simpan_pengguna') {
    const id = String(data.id || '');
    const username = String(data.username || '').trim().toLowerCase();
    const nama = String(data.nama || '').trim();
    if (!username || !nama) throw new Error('Username dan nama wajib diisi.');
    const existing = id ? db.pengguna.find((u) => u.id === id) : undefined;
    if (!existing && db.pengguna.some((u) => u.username.toLowerCase() === username)) {
      throw new Error(`Username "${username}" sudah dipakai.`);
    }
    if (existing) {
      existing.nama = nama;
      existing.no_hp = String(data.no_hp || '');
      existing.peran = data.peran === 'superadmin' ? 'superadmin' : 'operator';
      existing.aktif = data.aktif === 'FALSE' ? 'FALSE' : 'TRUE';
    } else {
      const salt = randomStr(16);
      const pwd = String(data.password || 'ampel2026');
      db.pengguna.push({
        id: `USR-${Date.now()}`,
        username,
        nama,
        no_hp: String(data.no_hp || ''),
        peran: data.peran === 'superadmin' ? 'superadmin' : 'operator',
        password_hash: await sha256Hex(`${salt}:${pwd}`),
        salt,
        aktif: 'TRUE',
        dibuat_pada: new Date().toISOString(),
        login_terakhir: '',
      });
    }
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'SIMPAN_PENGGUNA', detail: username });
    saveDb(db);
    return { username } as T;
  }

  if (action === 'reset_password_pengguna') {
    const user = db.pengguna.find((u) => u.id === data.id);
    if (!user) throw new Error('Pengguna tidak ditemukan.');
    const salt = randomStr(16);
    const pwd = String(data.password_baru || 'ampel2026');
    user.salt = salt;
    user.password_hash = await sha256Hex(`${salt}:${pwd}`);
    user.login_terakhir = '';
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'RESET_PASSWORD', detail: user.username });
    saveDb(db);
    return { reset: true } as T;
  }

  if (action === 'simpan_voucher') {
    const kode = String(data.kode || '').trim().toUpperCase();
    if (!kode) throw new Error('Kode voucher wajib diisi.');
    const existing = db.voucher.find((v) => v.kode.toUpperCase() === kode);
    const obj: Voucher = {
      kode,
      nama_promo: String(data.nama_promo || kode),
      tipe: (data.tipe as Voucher['tipe']) || 'nominal',
      nilai: Math.max(0, Number(data.nilai) || 0),
      maks_potongan: Math.max(0, Number(data.maks_potongan) || 0),
      minimal_belanja: Math.max(0, Number(data.minimal_belanja) || 0),
      kuota: Math.max(0, Number(data.kuota) || 0),
      terpakai: existing ? existing.terpakai : 0,
      maks_per_pelanggan: Math.max(0, Number(data.maks_per_pelanggan) || 1),
      berlaku_mulai: String(data.berlaku_mulai || ''),
      berlaku_sampai: String(data.berlaku_sampai || ''),
      khusus_produk: String(data.khusus_produk || ''),
      aktif: data.aktif === 'FALSE' ? 'FALSE' : 'TRUE',
      tampil_di_beranda: data.tampil_di_beranda === 'TRUE' ? 'TRUE' : 'FALSE',
    };
    if (existing) Object.assign(existing, obj);
    else db.voucher.push(obj);
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'VOUCHER', detail: kode });
    saveDb(db);
    return obj as T;
  }

  if (action === 'simpan_qris') {
    const payload = String(data.qris_payload || '').trim();
    if (!payload.startsWith('000201') || !payload.includes('5802ID')) {
      throw new Error('Payload QRIS tidak valid.');
    }
    db.pengaturan.qris_payload = payload;
    db.pengaturan.qris_nama_merchant = String(data.qris_nama_merchant || 'TOKO PKK AMPEL');
    if (data.qris_base64) db.pengaturan.qris_gambar_url = String(data.qris_base64);
    if (data.kode_unik_qris !== undefined) db.pengaturan.kode_unik_qris = data.kode_unik_qris === 'FALSE' ? 'FALSE' : 'TRUE';
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'SIMPAN_QRIS', detail: db.pengaturan.qris_nama_merchant });
    saveDb(db);
    return db.pengaturan as T;
  }

  if (action === 'set_saldo_awal_kas') {
    if (db.kas.length > 0) throw new Error('Saldo awal hanya dapat diisi saat buku kas masih kosong.');
    const saldoAwal = Math.max(0, Math.round(Number(data.saldo_awal) || 0));
    const saldo = appendKas(db, 'Saldo Awal Kas Toko PKK Kelurahan Ampel', 'lainnya', saldoAwal, 0, 'SALDO-AWAL', session.username);
    db.log.push({ waktu: new Date().toISOString(), pengguna: session.username, aksi: 'SALDO_AWAL_KAS', detail: `Rp${saldoAwal}` });
    saveDb(db);
    return { saldo } as T;
  }

  if (action === 'get_logs') {
    return [...db.log].reverse().slice(0, 300) as T;
  }

  throw new Error(`Aksi tidak dikenali: ${action}`);
}
