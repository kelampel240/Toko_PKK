export type Peran = 'pelanggan' | 'operator' | 'superadmin';

export interface PengaturanMap {
  nama_toko: string;
  logo_url: string;
  banner_url?: string;
  alamat_toko: string;
  no_wa_toko: string;
  qris_payload: string;
  qris_gambar_url: string;
  qris_nama_merchant: string;
  kode_unik_qris?: string;
  batasi_surabaya: string;
  biaya_antar: string;
  minimal_belanja_antar: string;
  jam_buka: string;
  jam_tutup: string;
  toko_buka: string;
  warna_utama: string;
  teks_banner: string;
  pengumuman: string;
  nama_penandatangan?: string;
  promo_produk_json?: string;
  [key: string]: string | undefined;
}

export interface PromoProduk {
  harga_coret: number;
  mulai?: string;
  sampai?: string;
}

export interface MenuItem {
  id_menu: string;
  label: string;
  ikon: string;
  peran: Peran;
  tampil: string;
  urutan: number;
}

export interface Pengguna {
  id: string;
  username: string;
  nama: string;
  no_hp: string;
  peran: 'superadmin' | 'operator';
  aktif: string;
  dibuat_pada: string;
  login_terakhir: string;
}

export interface SessionUser {
  token: string;
  id_pengguna: string;
  username: string;
  nama: string;
  peran: 'superadmin' | 'operator';
  wajib_ganti_password: boolean;
  kadaluarsa?: string;
}

export interface Mitra {
  id_mitra: string;
  nama: string;
  no_hp: string;
  alamat_produksi: string;
  rw: string;
  kecamatan: string;
  bank_ewallet: string;
  no_rekening: string;
  atas_nama: string;
  aktif: string;
}

export interface Kategori {
  id: string;
  nama: string;
  ikon: string;
  urutan: number;
  tampil: string;
}

export interface Produk {
  kode: string;
  nama: string;
  id_mitra: string;
  id_kategori: string;
  satuan: string;
  harga_jual: number;
  jasa_pkk_tipe?: 'nominal' | 'persen';
  jasa_pkk_nilai?: number;
  stok: number;
  stok_minimum?: number;
  foto_url: string;
  deskripsi: string;
  tampil: string;
  dibuat_pada?: string;
}

export interface StokMasuk {
  id: string;
  tanggal: string;
  kode: string;
  id_mitra: string;
  jumlah: number;
  keterangan: string;
  dicatat_oleh: string;
}

export interface StokKeluarLain {
  id: string;
  tanggal: string;
  kode: string;
  jumlah: number;
  alasan: 'rusak' | 'kadaluarsa' | 'diambil_mitra' | 'koreksi';
  keterangan: string;
  dicatat_oleh: string;
}

export type StatusPesanan =
  | 'Menunggu Pembayaran'
  | 'Menunggu Verifikasi'
  | 'Dibayar'
  | 'Diproses'
  | 'Siap Diambil'
  | 'Sedang Diantar'
  | 'Selesai'
  | 'Dibatalkan'
  | 'Kadaluarsa';

export interface Pesanan {
  id_pesanan: string;
  tanggal: string;
  id_pelanggan: string;
  nama: string;
  no_hp: string;
  alamat: string;
  metode_ambil: 'ambil_di_toko' | 'diantar';
  subtotal: number;
  kode_voucher: string;
  diskon: number;
  biaya_antar: number;
  total_bayar: number;
  metode_bayar: 'qris' | 'tunai';
  status: StatusPesanan;
  bukti_bayar_url: string;
  diverifikasi_oleh: string;
  catatan: string;
}

export interface PesananDetail {
  id_pesanan: string;
  kode: string;
  nama: string;
  id_mitra: string;
  qty: number;
  harga_jual: number;
  jasa_pkk_per_unit: number;
  subtotal: number;
  jasa_pkk_total: number;
  hak_mitra: number;
  status_setor: 'belum' | 'sudah';
  id_setoran: string;
}

export interface Voucher {
  kode: string;
  nama_promo: string;
  tipe: 'persen' | 'nominal' | 'gratis_antar';
  nilai: number;
  maks_potongan: number;
  minimal_belanja: number;
  kuota: number;
  terpakai: number;
  maks_per_pelanggan: number;
  berlaku_mulai: string;
  berlaku_sampai: string;
  khusus_produk: string;
  aktif: string;
  tampil_di_beranda: string;
}

export interface PemakaianVoucher {
  kode: string;
  id_pesanan: string;
  no_hp: string;
  potongan: number;
  tanggal: string;
}

export interface SetoranMitra {
  id_setoran: string;
  tanggal: string;
  id_mitra: string;
  periode_dari: string;
  periode_sampai: string;
  total_penjualan: number;
  total_jasa_pkk: number;
  total_dibayar: number;
  metode: string;
  bukti_url: string;
  dicatat_oleh: string;
}

export interface KasEntry {
  id: string;
  tanggal: string;
  uraian: string;
  kategori: 'jasa_pkk' | 'subsidi_voucher' | 'ongkir' | 'operasional' | 'lainnya';
  debet: number;
  kredit: number;
  saldo: number;
  ref: string;
  dicatat_oleh: string;
}

export interface Inventaris {
  id: string;
  nama_aset: string;
  tanggal_beli: string;
  jumlah: number;
  baik: number;
  rusak_ringan: number;
  rusak_berat: number;
  harga: number;
  keterangan: string;
}

export interface LogEntry {
  waktu: string;
  pengguna: string;
  aksi: string;
  detail: string;
}

export interface CartItem {
  kode: string;
  qty: number;
}

export interface CustomerProfile {
  nama: string;
  no_hp: string;
  kecamatan: string;
  kelurahan: string;
  alamat: string;
  rt_rw: string;
}

export interface PublicDataResponse {
  pengaturan: PengaturanMap;
  kategori: Kategori[];
  produk: Produk[];
  voucher: Voucher[];
  menu: MenuItem[];
}

export interface AdminDataResponse {
  pengaturan: PengaturanMap;
  menu: MenuItem[];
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
  pelanggan: Array<{
    id: string;
    nama: string;
    no_hp: string;
    kecamatan: string;
    kelurahan: string;
    alamat: string;
    rt_rw: string;
    dibuat_pada: string;
    total_belanja: number;
  }>;
  pengguna?: Pengguna[];
  log?: LogEntry[];
}
