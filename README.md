# Toko PKK Kelurahan Ampel — Surabaya

Aplikasi web toko online sistem titip jual (konsinyasi) milik **TP PKK Kelurahan Ampel, Kota Surabaya**. Warga / UMKM bertindak sebagai **Mitra** penitip barang, sedangkan toko mencatat penjualan, jasa PKK, stok barang, kas otomatis, setoran ke mitra, QRIS dinamis, dan laporan secara terstruktur.

---

## 1. Memasang Backend Google Apps Script (`Code.gs`)

1. Buka Google Spreadsheet database Anda:
   - ID Spreadsheet: `1ZRMhMRpBrm2ILWGqTO_BAElrmnM9tgDLjFa0HbgB_Sw`
   - Folder Google Drive untuk foto/QRIS/bukti bayar: `1rh2hWXwfnYJtKEI79eoGy68H1Y1FoEG_`
2. Di menu atas Google Spreadsheet, klik **Extensions → Apps Script**.
3. Hapus seluruh kode bawaan di editor (`Code.gs`), lalu salin dan tempel seluruh isi file `Code.gs` dari proyek ini.
4. Tekan **Save** (`Ctrl+S`).
5. Pada dropdown fungsi di bagian atas editor Apps Script, pilih **`setup`** lalu klik **Run**.
6. Saat diminta izin akses (Spreadsheet, Google Drive, dan Trigger), klik **Review permissions → Advanced → Go to ... (unsafe) → Allow**.
7. Fungsi `setup()` akan otomatis:
   - Membuat 18 sheet lengkap beserta baris header (`PENGATURAN`, `MENU`, `PENGGUNA`, `SESI`, `PELANGGAN`, `MITRA`, `KATEGORI`, `PRODUK`, `STOK_MASUK`, `STOK_KELUAR_LAIN`, `PESANAN`, `PESANAN_DETAIL`, `VOUCHER`, `PEMAKAIAN_VOUCHER`, `SETORAN_MITRA`, `KAS`, `INVENTARIS`, `LOG`).
   - Mengisi 20 produk awal (`R0021`–`R0146`), 5 kategori, 4 mitra RW (RW 2, RW 4, RW 10, RW 14), menu default, dan pengaturan awal.
   - Membuat akun Super Admin bawaan:
     - Username: `superadmin`
     - Kata sandi awal: `ampel2026`
   - Memasang *time-driven trigger* tiap 15 menit untuk membatalkan pesanan yang belum dibayar lebih dari 2 jam dan mengembalikan stok secara otomatis.
8. Klik **Deploy → New deployment**:
   - Select type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
9. Klik **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`).

---

## 2. Menghubungkan Frontend ke `Code.gs`

Buka file `src/config.ts` dan tempelkan URL Web App Apps Script Anda pada `API_URL`:

```ts
export const API_URL = 'https://script.google.com/macros/s/XXXX/exec';
```

> Catatan: Selama `API_URL` masih kosong (`""`), aplikasi otomatis berjalan dalam **Mode Lokal** (tersimpan di browser) agar dapat dicoba langsung tanpa server.

---

## 3. Cara Mengganti Password Super Admin Pertama Kali

1. Buka website toko, klik **Masuk Petugas** di menu atas.
2. Masukkan username `superadmin` dan kata sandi bawaan `ampel2026`.
3. Sistem otomatis menampilkan layar **Wajib Ganti Kata Sandi**.
4. Masukkan kata sandi baru (minimal 6 karakter, tidak boleh sama dengan `ampel2026`) lalu klik **Simpan & Lanjutkan**.

---

## 4. Menjalankan, Menguji & Build Frontend

```bash
# Instal dependensi
npm install

# Jalankan mode pengembangan (port 3000)
npm run dev

# Jalankan unit test QRIS dinamis & CRC16-CCITT
npx tsx src/utils/qris.test.ts

# Build produksi (hasil di folder dist/)
npm run build
```

---

## 5. Cara Deploy Frontend (GitHub Pages / Firebase Hosting)

### Opsi A: Firebase Hosting
1. Instal Firebase CLI: `npm install -g firebase-tools`
2. Login: `firebase login`
3. Jalankan `npm run build`
4. Jalankan `firebase init hosting` (arahkan public directory ke `dist`, pilih SPA rewrite `Yes`)
5. Jalankan `firebase deploy`

### Opsi B: GitHub Pages (misal `https://kelampel240.github.io/Toko-PKK/`)
1. Proyek ini sudah dilengkapi `base: './'` di `vite.config.ts` dan workflow otomatis di `.github/workflows/deploy.yml`.
2. Jangan arahkan GitHub Pages ke branch utama mentah (karena browser tidak bisa menjalankan `/src/main.tsx` secara langsung dan akan tampil layar putih).
3. Di repositori GitHub Anda, buka **Settings → Pages → Build and deployment → Source**, pilih **GitHub Actions**.
4. Setiap kali Anda push perubahan ke branch `main`/`master`, GitHub otomatis menjalankan `npm run build` dan menerbitkan folder `dist/` ke GitHub Pages.

---

## 6. Mengatur QRIS Dinamis

1. Masuk sebagai **Super Admin → QRIS Dinamis**.
2. Unggah gambar QRIS statis resmi milik toko (dari aplikasi merchant bank/e-wallet).
3. Sistem otomatis membaca payload EMVCo, memvalidasi tag `5802ID` dan checksum `CRC16`, serta menampilkan nama merchant dan kota.
4. Klik **Simpan Pengaturan QRIS**. Setiap pesanan pelanggan selanjutnya otomatis mendapat kode QRIS yang sudah terisi nominal total bayarnya.
5. **Penting**: QRIS ini tidak mengonfirmasi pembayaran secara otomatis. Operator tetap memeriksa mutasi masuk di aplikasi merchant lalu menekan tombol **Verifikasi Bayar**.

## Catatan Perbaikan & Pembaruan

1. **Build GitHub bersih**: Paket yang tidak terpakai (`esbuild`, `express`, `dotenv`, `@google/genai`, `tsx`) dan `bun.lock` dihapus sehingga `npm install && npm run build` berjalan mulus di GitHub Actions.
2. **Keamanan & Privasi Warga**: Nomor pesanan memakai kode acak (`AMP-261214-A1B2C3`). Halaman "Lacak" dan "Pesanan Saya" menyembunyikan alamat lengkap, menyamarkan nomor HP, dan menyembunyikan rincian jasa PKK/hak mitra.
3. **Keamanan Login & Upload**: Batas 5x gagal login per 15 menit, token sesi UUID, dan validasi foto maks 3 MB (JPG/PNG/WEBP).
4. **Ringan di HP**: Gambar produk terkompresi (±385 KB total) dan panel admin dimuat terpisah (*lazy-load*).

Setelah memperbarui `Code.gs` di Apps Script: **Deploy → Manage deployments → Edit → Version: New version → Deploy**, supaya URL `/exec` tetap sama.
