/**
 * ============================================================================
 * TOKO PKK KELURAHAN AMPEL — BACKEND GOOGLE APPS SCRIPT (Code.gs)
 * ============================================================================
 * Cara pasang:
 * 1. Buka Google Spreadsheet ID: 1ZRMhMRpBrm2ILWGqTO_BAElrmnM9tgDLjFa0HbgB_Sw
 * 2. Klik Extensions -> Apps Script
 * 3. Hapus isi bawaan, tempel seluruh isi file Code.gs ini, lalu Simpan (Ctrl+S)
 * 4. Pilih fungsi "setup" di toolbar atas -> klik Run (jalankan sekali)
 * 5. Berikan izin akses Spreadsheet & Google Drive saat diminta
 * 6. Klik Deploy -> New deployment -> Type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 7. Salin URL Web App (/exec) ke src/config.ts pada proyek frontend
 * ============================================================================
 */

var SPREADSHEET_ID = '1ZRMhMRpBrm2ILWGqTO_BAElrmnM9tgDLjFa0HbgB_Sw';
var DRIVE_FOLDER_ID = '1rh2hWXwfnYJtKEI79eoGy68H1Y1FoEG_';
var CACHE_KEY_PUBLIC = 'TOKO_AMPEL_PUBLIC_V2';
var SESSION_HOURS = 12;

var SURABAYA_KECAMATAN = [
  'Asemrowo', 'Benowo', 'Bubutan', 'Bulak', 'Dukuh Pakis',
  'Gayungan', 'Genteng', 'Gubeng', 'Gunung Anyar', 'Jambangan',
  'Karang Pilang', 'Kenjeran', 'Krembangan', 'Lakarsantri', 'Mulyorejo',
  'Pabean Cantian', 'Pakal', 'Rungkut', 'Sambikerep', 'Sawahan',
  'Semampir', 'Simokerto', 'Sukolilo', 'Sukomanunggal', 'Tambaksari',
  'Tandes', 'Tegalsari', 'Tenggilis Mejoyo', 'Wiyung', 'Wonocolo',
  'Wonokromo'
];

var SHEET_SCHEMAS = {
  PENGATURAN: ['kunci', 'nilai'],
  MENU: ['id_menu', 'label', 'ikon', 'peran', 'tampil', 'urutan'],
  PENGGUNA: ['id', 'username', 'nama', 'no_hp', 'peran', 'password_hash', 'salt', 'aktif', 'dibuat_pada', 'login_terakhir'],
  SESI: ['token', 'id_pengguna', 'peran', 'kadaluarsa'],
  PELANGGAN: ['id', 'nama', 'no_hp', 'kecamatan', 'kelurahan', 'alamat', 'rt_rw', 'dibuat_pada', 'total_belanja'],
  MITRA: ['id_mitra', 'nama', 'no_hp', 'alamat_produksi', 'rw', 'kecamatan', 'bank_ewallet', 'no_rekening', 'atas_nama', 'aktif'],
  KATEGORI: ['id', 'nama', 'ikon', 'urutan', 'tampil'],
  PRODUK: ['kode', 'nama', 'id_mitra', 'id_kategori', 'satuan', 'harga_jual', 'jasa_pkk_tipe', 'jasa_pkk_nilai', 'stok', 'stok_minimum', 'foto_url', 'deskripsi', 'tampil', 'dibuat_pada'],
  STOK_MASUK: ['id', 'tanggal', 'kode', 'id_mitra', 'jumlah', 'keterangan', 'dicatat_oleh'],
  STOK_KELUAR_LAIN: ['id', 'tanggal', 'kode', 'jumlah', 'alasan', 'keterangan', 'dicatat_oleh'],
  PESANAN: ['id_pesanan', 'tanggal', 'id_pelanggan', 'nama', 'no_hp', 'alamat', 'metode_ambil', 'subtotal', 'kode_voucher', 'diskon', 'biaya_antar', 'total_bayar', 'metode_bayar', 'status', 'bukti_bayar_url', 'diverifikasi_oleh', 'catatan'],
  PESANAN_DETAIL: ['id_pesanan', 'kode', 'nama', 'id_mitra', 'qty', 'harga_jual', 'jasa_pkk_per_unit', 'subtotal', 'jasa_pkk_total', 'hak_mitra', 'status_setor', 'id_setoran'],
  VOUCHER: ['kode', 'nama_promo', 'tipe', 'nilai', 'maks_potongan', 'minimal_belanja', 'kuota', 'terpakai', 'maks_per_pelanggan', 'berlaku_mulai', 'berlaku_sampai', 'khusus_produk', 'aktif', 'tampil_di_beranda'],
  PEMAKAIAN_VOUCHER: ['kode', 'id_pesanan', 'no_hp', 'potongan', 'tanggal'],
  SETORAN_MITRA: ['id_setoran', 'tanggal', 'id_mitra', 'periode_dari', 'periode_sampai', 'total_penjualan', 'total_jasa_pkk', 'total_dibayar', 'metode', 'bukti_url', 'dicatat_oleh'],
  KAS: ['id', 'tanggal', 'uraian', 'kategori', 'debet', 'kredit', 'saldo', 'ref', 'dicatat_oleh'],
  INVENTARIS: ['id', 'nama_aset', 'tanggal_beli', 'jumlah', 'baik', 'rusak_ringan', 'rusak_berat', 'harga', 'keterangan'],
  LOG: ['waktu', 'pengguna', 'aksi', 'detail']
};

function getSpreadsheet_() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function nowIso_() {
  return new Date().toISOString();
}

function sha256_(text) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < digest.length; i++) {
    var b = digest[i];
    if (b < 0) b += 256;
    var h = b.toString(16);
    if (h.length === 1) h = '0' + h;
    hex += h;
  }
  return hex;
}

function randomToken_(len) {
  var strong = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  if (strong.length >= (len || 32)) return strong.substring(0, len || 32);
  var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  var out = '';
  for (var i = 0; i < (len || 32); i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return jsonResponse_({
    ok: true,
    data: {
      service: 'Toko PKK Kelurahan Ampel API',
      status: 'aktif'
    }
  });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'Permintaan tidak berisi data JSON.' });
    }
    var req = JSON.parse(e.postData.contents);
    var action = String(req.action || '');
    var token = String(req.token || '');
    var data = req.data || {};

    var publicActions = {
      'get_public_data': handleGetPublicData_,
      'cek_voucher': handleCekVoucher_,
      'buat_pesanan': handleBuatPesanan_,
      'unggah_bukti_bayar': handleUnggahBuktiBayar_,
      'lacak_pesanan': handleLacakPesanan_,
      'pesanan_saya': handlePesananSaya_,
      'login': handleLogin_
    };

    if (publicActions[action]) {
      var resPublic = publicActions[action](data);
      return jsonResponse_({ ok: true, data: resPublic });
    }

    // Aksi yang butuh sesi login
    var session = requireSession_(token);

    if (action === 'logout') {
      return jsonResponse_({ ok: true, data: handleLogout_(token) });
    }
    if (action === 'cek_sesi') {
      return jsonResponse_({ ok: true, data: session });
    }
    if (action === 'ganti_password_pertama') {
      return jsonResponse_({ ok: true, data: handleGantiPasswordPertama_(session, data) });
    }

    var operatorActions = {
      'get_admin_data': handleGetAdminData_,
      'verifikasi_bayar': handleVerifikasiBayar_,
      'ubah_status_pesanan': handleUbahStatusPesanan_,
      'batalkan_pesanan': handleBatalkanPesanan_,
      'pos_kasir': handlePosKasir_,
      'tambah_stok_masuk': handleTambahStokMasuk_,
      'tambah_stok_keluar': handleTambahStokKeluar_,
      'simpan_produk': handleSimpanProduk_,
      'simpan_mitra': handleSimpanMitra_,
      'catat_setoran_mitra': handleCatatSetoranMitra_,
      'tambah_kas_operasional': handleTambahKasOperasional_,
      'simpan_inventaris': handleSimpanInventaris_,
      'unggah_gambar': handleUnggahGambar_,
      'daftar_gambar_drive': handleDaftarGambarDrive_
    };

    if (operatorActions[action]) {
      var resOp = operatorActions[action](session, data);
      return jsonResponse_({ ok: true, data: resOp });
    }

    var superAdminActions = {
      'simpan_pengaturan': handleSimpanPengaturan_,
      'simpan_menu': handleSimpanMenu_,
      'simpan_pengguna': handleSimpanPengguna_,
      'reset_password_pengguna': handleResetPasswordPengguna_,
      'simpan_voucher': handleSimpanVoucher_,
      'simpan_qris': handleSimpanQris_,
      'set_saldo_awal_kas': handleSetSaldoAwalKas_,
      'get_logs': handleGetLogs_
    };

    if (superAdminActions[action]) {
      if (session.peran !== 'superadmin') {
        throw new Error('Akses ditolak. Fitur ini khusus Super Admin.');
      }
      var resSa = superAdminActions[action](session, data);
      return jsonResponse_({ ok: true, data: resSa });
    }

    return jsonResponse_({ ok: false, error: 'Aksi tidak dikenali: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

/* ============================================================================
 * HELPERS TABEL SPREADSHEET
 * ============================================================================ */

function getSheet_(name) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    throw new Error('Sheet "' + name + '" belum dibuat. Jalankan fungsi setup() terlebih dahulu.');
  }
  return sheet;
}

function readAll_(sheetName) {
  var sheet = getSheet_(sheetName);
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];
  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var headers = values[0].map(function (h) { return String(h).trim(); });
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var rowObj = {};
    var empty = true;
    for (var c = 0; c < headers.length; c++) {
      var val = values[r][c];
      if (typeof val === 'boolean') {
        val = val ? 'TRUE' : 'FALSE';
      } else if (val instanceof Date) {
        if (val.getFullYear() === 1899) {
          val = Utilities.formatDate(val, 'Asia/Jakarta', 'HH:mm');
        } else {
          val = val.toISOString();
        }
      }
      if (headers[c] === 'no_hp' && val !== '' && val !== null && val !== undefined) {
        var sPhone = String(val).trim();
        if (/^8[0-9]{7,13}$/.test(sPhone)) val = '0' + sPhone;
      }
      if (val !== '' && val !== null && val !== undefined) empty = false;
      rowObj[headers[c]] = val === undefined || val === null ? '' : val;
    }
    if (!empty) {
      rowObj._rowIndex = r + 1;
      rows.push(rowObj);
    }
  }
  return rows;
}

function appendRowObj_(sheetName, obj) {
  var sheet = getSheet_(sheetName);
  var headers = SHEET_SCHEMAS[sheetName];
  var row = headers.map(function (h) {
    return obj[h] !== undefined && obj[h] !== null ? obj[h] : '';
  });
  sheet.appendRow(row);
}

function updateRowObj_(sheetName, rowIndex, obj) {
  var sheet = getSheet_(sheetName);
  var headers = SHEET_SCHEMAS[sheetName];
  var row = headers.map(function (h) {
    return obj[h] !== undefined && obj[h] !== null ? obj[h] : '';
  });
  sheet.getRange(rowIndex, 1, 1, headers.length).setValues([row]);
}

function invalidatePublicCache_() {
  try {
    CacheService.getScriptCache().remove(CACHE_KEY_PUBLIC);
  } catch (e) {}
}

function writeLog_(pengguna, aksi, detail) {
  try {
    appendRowObj_('LOG', {
      waktu: nowIso_(),
      pengguna: pengguna || 'sistem',
      aksi: aksi,
      detail: typeof detail === 'string' ? detail : JSON.stringify(detail)
    });
  } catch (e) {}
}

function getSettingsMap_() {
  var rows = readAll_('PENGATURAN');
  var map = {};
  rows.forEach(function (r) {
    var k = String(r.kunci);
    var v = String(r.nilai);
    if (k === 'no_wa_toko' && /^8[0-9]{7,13}$/.test(v)) {
      v = '0' + v;
    }
    map[k] = v;
  });
  return map;
}

function setSetting_(kunci, nilai) {
  var rows = readAll_('PENGATURAN');
  var found = null;
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].kunci) === String(kunci)) {
      found = rows[i];
      break;
    }
  }
  if (found) {
    updateRowObj_('PENGATURAN', found._rowIndex, { kunci: kunci, nilai: String(nilai) });
  } else {
    appendRowObj_('PENGATURAN', { kunci: kunci, nilai: String(nilai) });
  }
}

/* ============================================================================
 * VALIDASI & RUMUS BACKEND
 * ============================================================================ */

function normalizePhone_(phone) {
  var p = String(phone || '').replace(/[^0-9]/g, '');
  if (p.indexOf('62') === 0) {
    p = '0' + p.slice(2);
  }
  return p;
}

function validateIndoPhone_(phone) {
  var p = normalizePhone_(phone);
  if (!/^08[0-9]{8,12}$/.test(p)) {
    throw new Error('Nomor WhatsApp harus format Indonesia yang valid (diawali 08, 10–14 digit).');
  }
  return p;
}

function computeProductFeePerUnit_(produk) {
  var harga = Math.max(0, Number(produk.harga_jual) || 0);
  var tipe = String(produk.jasa_pkk_tipe || 'nominal');
  var nilai = Math.max(0, Number(produk.jasa_pkk_nilai) || 0);
  if (tipe === 'persen') {
    return Math.round(harga * nilai / 100);
  }
  return Math.round(nilai);
}

function computeProductStock_(kode, stokMasukRows, detailRows, pesananStatusMap, stokKeluarRows) {
  var masuk = 0;
  for (var i = 0; i < stokMasukRows.length; i++) {
    if (String(stokMasukRows[i].kode) === kode) {
      masuk += Number(stokMasukRows[i].jumlah) || 0;
    }
  }
  var terjual = 0;
  for (var j = 0; j < detailRows.length; j++) {
    if (String(detailRows[j].kode) === kode) {
      var st = pesananStatusMap[String(detailRows[j].id_pesanan)] || '';
      // Stok direservasi sejak dibuat (kecuali Dibatalkan/Kadaluarsa)
      if (st !== 'Dibatalkan' && st !== 'Kadaluarsa' && st !== '') {
        terjual += Number(detailRows[j].qty) || 0;
      }
    }
  }
  var keluar = 0;
  for (var k = 0; k < stokKeluarRows.length; k++) {
    if (String(stokKeluarRows[k].kode) === kode) {
      keluar += Number(stokKeluarRows[k].jumlah) || 0;
    }
  }
  return masuk - terjual - keluar;
}

function syncProductStocks_() {
  var produkRows = readAll_('PRODUK');
  var stokMasukRows = readAll_('STOK_MASUK');
  var detailRows = readAll_('PESANAN_DETAIL');
  var pesananRows = readAll_('PESANAN');
  var stokKeluarRows = readAll_('STOK_KELUAR_LAIN');

  var statusMap = {};
  pesananRows.forEach(function (p) {
    statusMap[String(p.id_pesanan)] = String(p.status);
  });

  produkRows.forEach(function (prod) {
    var stokBaru = computeProductStock_(String(prod.kode), stokMasukRows, detailRows, statusMap, stokKeluarRows);
    if (Number(prod.stok) !== stokBaru) {
      prod.stok = stokBaru;
      updateRowObj_('PRODUK', prod._rowIndex, prod);
    }
  });
}

function appendKasEntry_(uraian, kategori, debet, kredit, ref, dicatatOleh) {
  var kasRows = readAll_('KAS');
  var lastSaldo = 0;
  if (kasRows.length > 0) {
    lastSaldo = Number(kasRows[kasRows.length - 1].saldo) || 0;
  }
  var d = Math.round(Number(debet) || 0);
  var k = Math.round(Number(kredit) || 0);
  var saldoBaru = lastSaldo + d - k;
  var id = 'KAS-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMddHHmmss') + '-' + Math.floor(Math.random() * 900 + 100);
  appendRowObj_('KAS', {
    id: id,
    tanggal: nowIso_(),
    uraian: uraian,
    kategori: kategori,
    debet: d,
    kredit: k,
    saldo: saldoBaru,
    ref: ref || '',
    dicatat_oleh: dicatatOleh || 'sistem'
  });
  return saldoBaru;
}

/* ============================================================================
 * GOOGLE DRIVE UPLOAD
 * ============================================================================ */

function saveBase64ToDrive_(base64DataUrl, fileNamePrefix) {
  if (!base64DataUrl || String(base64DataUrl).indexOf('data:') !== 0) {
    throw new Error('Format berkas gambar tidak valid.');
  }
  var parts = String(base64DataUrl).split(',');
  var meta = parts[0];
  var base64 = parts[1];
  var mimeMatch = meta.match(/data:([^;]+);/);
  var mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  if (!/^image\/(jpeg|jpg|png|webp)$/.test(mimeType)) {
    throw new Error('Berkas harus berupa gambar JPG/PNG/WEBP.');
  }
  var ext = mimeType.indexOf('png') !== -1 ? 'png' : 'jpg';
  var bytes = Utilities.base64Decode(base64);
  if (bytes.length > 3 * 1024 * 1024) {
    throw new Error('Ukuran gambar maksimal 3 MB.');
  }
  var blob = Utilities.newBlob(bytes, mimeType, (fileNamePrefix || 'ampel') + '_' + Date.now() + '.' + ext);
  var folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return 'https://lh3.googleusercontent.com/d/' + file.getId() + '=w800';
}

/* ============================================================================
 * AUTH & SESI
 * ============================================================================ */

function requireSession_(token) {
  if (!token) throw new Error('Sesi tidak ditemukan. Silakan masuk kembali.');
  var sesiRows = readAll_('SESI');
  var now = Date.now();
  var found = null;
  for (var i = 0; i < sesiRows.length; i++) {
    if (String(sesiRows[i].token) === token) {
      found = sesiRows[i];
      break;
    }
  }
  if (!found) throw new Error('Sesi tidak valid. Silakan masuk kembali.');
  var exp = new Date(found.kadaluarsa).getTime();
  if (isNaN(exp) || exp < now) {
    throw new Error('Sesi telah berakhir (12 jam). Silakan masuk kembali.');
  }
  var users = readAll_('PENGGUNA');
  var user = null;
  for (var j = 0; j < users.length; j++) {
    if (String(users[j].id) === String(found.id_pengguna)) {
      user = users[j];
      break;
    }
  }
  if (!user || String(user.aktif) !== 'TRUE') {
    throw new Error('Akun pengguna tidak aktif.');
  }
  return {
    token: found.token,
    id_pengguna: user.id,
    username: user.username,
    nama: user.nama,
    peran: user.peran,
    wajib_ganti_password: String(user.login_terakhir || '') === ''
  };
}

function handleLogin_(data) {
  var username = String(data.username || '').trim().toLowerCase();
  var password = String(data.password || '');
  if (!username || !password) {
    throw new Error('Username dan kata sandi wajib diisi.');
  }
  // Batasi percobaan login: maks 5x gagal per username per 15 menit.
  var cache = CacheService.getScriptCache();
  var failKey = 'login_gagal_' + username;
  var gagal = Number(cache.get(failKey) || 0);
  if (gagal >= 5) {
    throw new Error('Terlalu banyak percobaan masuk. Coba lagi 15 menit lagi.');
  }
  var catatGagal = function () { cache.put(failKey, String(gagal + 1), 900); };

  var users = readAll_('PENGGUNA');
  var user = null;
  for (var i = 0; i < users.length; i++) {
    if (String(users[i].username).toLowerCase() === username) {
      user = users[i];
      break;
    }
  }
  if (!user) { catatGagal(); throw new Error('Username atau kata sandi salah.'); }
  if (String(user.aktif) !== 'TRUE') throw new Error('Akun dinonaktifkan oleh Super Admin.');

  var expectedHash = sha256_(String(user.salt) + ':' + password);
  if (expectedHash !== String(user.password_hash)) {
    catatGagal();
    throw new Error('Username atau kata sandi salah.');
  }
  cache.remove(failKey);

  var token = randomToken_(40);
  var kadaluarsa = new Date(Date.now() + SESSION_HOURS * 3600 * 1000).toISOString();
  appendRowObj_('SESI', {
    token: token,
    id_pengguna: user.id,
    peran: user.peran,
    kadaluarsa: kadaluarsa
  });

  var firstLogin = String(user.login_terakhir || '') === '';
  if (!firstLogin) {
    user.login_terakhir = nowIso_();
    updateRowObj_('PENGGUNA', user._rowIndex, user);
  }
  writeLog_(user.username, 'LOGIN', 'Masuk sebagai ' + user.peran);

  return {
    token: token,
    id_pengguna: user.id,
    username: user.username,
    nama: user.nama,
    peran: user.peran,
    wajib_ganti_password: firstLogin,
    kadaluarsa: kadaluarsa
  };
}

function handleLogout_(token) {
  var sheet = getSheet_('SESI');
  var rows = readAll_('SESI');
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i].token) === token) {
      sheet.deleteRow(rows[i]._rowIndex);
    }
  }
  return { logged_out: true };
}

function handleGantiPasswordPertama_(session, data) {
  var passwordBaru = String(data.password_baru || '');
  if (passwordBaru.length < 6) {
    throw new Error('Kata sandi baru minimal 6 karakter.');
  }
  var users = readAll_('PENGGUNA');
  var user = null;
  for (var i = 0; i < users.length; i++) {
    if (String(users[i].id) === String(session.id_pengguna)) {
      user = users[i];
      break;
    }
  }
  if (!user) throw new Error('Pengguna tidak ditemukan.');
  var newSalt = randomToken_(16);
  user.salt = newSalt;
  user.password_hash = sha256_(newSalt + ':' + passwordBaru);
  user.login_terakhir = nowIso_();
  updateRowObj_('PENGGUNA', user._rowIndex, user);
  writeLog_(user.username, 'GANTI_PASSWORD', 'Mengganti kata sandi login pertama');
  return { updated: true };
}

/* ============================================================================
 * ENDPOINT PUBLIK (PELANGGAN)
 * ============================================================================ */

function handleGetPublicData_() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get(CACHE_KEY_PUBLIC);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (e) {}
  }

  var pengaturan = getSettingsMap_();
  var kategori = readAll_('KATEGORI')
    .filter(function (k) { return String(k.tampil) === 'TRUE'; })
    .sort(function (a, b) { return Number(a.urutan) - Number(b.urutan); });

  var produk = readAll_('PRODUK')
    .filter(function (p) { return String(p.tampil) === 'TRUE'; })
    .map(function (p) {
      return {
        kode: p.kode,
        nama: p.nama,
        id_mitra: p.id_mitra,
        id_kategori: p.id_kategori,
        satuan: p.satuan,
        harga_jual: Number(p.harga_jual) || 0,
        stok: Number(p.stok) || 0,
        foto_url: p.foto_url,
        deskripsi: p.deskripsi,
        tampil: p.tampil
      };
    });

  var now = Date.now();
  var voucherBeranda = readAll_('VOUCHER').filter(function (v) {
    if (String(v.aktif) !== 'TRUE' || String(v.tampil_di_beranda) !== 'TRUE') return false;
    if (Number(v.kuota) > 0 && Number(v.terpakai) >= Number(v.kuota)) return false;
    var mulai = v.berlaku_mulai ? new Date(v.berlaku_mulai).getTime() : 0;
    var sampai = v.berlaku_sampai ? new Date(v.berlaku_sampai).getTime() : 9999999999999;
    return now >= mulai && now <= sampai;
  });

  var menu = readAll_('MENU')
    .filter(function (m) { return String(m.peran) === 'pelanggan' && String(m.tampil) === 'TRUE'; })
    .sort(function (a, b) { return Number(a.urutan) - Number(b.urutan); });

  var result = {
    pengaturan: pengaturan,
    kategori: kategori,
    produk: produk,
    voucher: voucherBeranda,
    menu: menu
  };

  try {
    cache.put(CACHE_KEY_PUBLIC, JSON.stringify(result), 60);
  } catch (e) {}
  return result;
}

function evaluateVoucher_(kodeVoucher, noHp, itemsSubtotal, itemsMap, metodeAmbil, biayaAntar) {
  var kode = String(kodeVoucher || '').trim().toUpperCase();
  if (!kode) return { diskon: 0, voucher: null, ongkirGratis: false };

  var vouchers = readAll_('VOUCHER');
  var v = null;
  for (var i = 0; i < vouchers.length; i++) {
    if (String(vouchers[i].kode).toUpperCase() === kode) {
      v = vouchers[i];
      break;
    }
  }
  if (!v) throw new Error('Kode promo "' + kode + '" tidak ditemukan.');
  if (String(v.aktif) !== 'TRUE') throw new Error('Voucher promo sudah tidak aktif.');

  var now = Date.now();
  if (v.berlaku_mulai && now < new Date(v.berlaku_mulai).getTime()) {
    throw new Error('Voucher promo belum memasuki masa berlaku.');
  }
  if (v.berlaku_sampai && now > new Date(v.berlaku_sampai).getTime()) {
    throw new Error('Masa berlaku voucher promo sudah habis.');
  }
  var kuota = Number(v.kuota) || 0;
  var terpakai = Number(v.terpakai) || 0;
  if (kuota > 0 && terpakai >= kuota) {
    throw new Error('Kuota voucher promo sudah habis.');
  }

  var minBelanja = Number(v.minimal_belanja) || 0;
  if (itemsSubtotal < minBelanja) {
    throw new Error('Belanja minimal Rp' + minBelanja.toLocaleString('id-ID') + ' untuk memakai voucher ini.');
  }

  var maksPerPel = Number(v.maks_per_pelanggan) || 0;
  if (maksPerPel > 0 && noHp) {
    var normPhone = normalizePhone_(noHp);
    var pemakaian = readAll_('PEMAKAIAN_VOUCHER');
    var count = 0;
    for (var j = 0; j < pemakaian.length; j++) {
      if (String(pemakaian[j].kode).toUpperCase() === kode && normalizePhone_(pemakaian[j].no_hp) === normPhone) {
        count++;
      }
    }
    if (count >= maksPerPel) {
      throw new Error('Batas pemakaian voucher untuk nomor WhatsApp ini sudah tercapai.');
    }
  }

  var khusus = String(v.khusus_produk || '').trim();
  var eligibleSubtotal = itemsSubtotal;
  if (khusus) {
    var allowedCodes = khusus.split(',').map(function (s) { return s.trim(); });
    eligibleSubtotal = 0;
    Object.keys(itemsMap).forEach(function (k) {
      if (allowedCodes.indexOf(k) !== -1) {
        eligibleSubtotal += itemsMap[k];
      }
    });
    if (eligibleSubtotal <= 0) {
      throw new Error('Voucher ini hanya berlaku untuk produk tertentu.');
    }
  }

  var diskon = 0;
  var ongkirGratis = false;
  var tipe = String(v.tipe);
  var nilai = Number(v.nilai) || 0;
  var maksPot = Number(v.maks_potongan) || 0;

  if (tipe === 'persen') {
    diskon = Math.round(eligibleSubtotal * nilai / 100);
    if (maksPot > 0 && diskon > maksPot) diskon = maksPot;
  } else if (tipe === 'nominal') {
    diskon = Math.round(nilai);
  } else if (tipe === 'gratis_antar') {
    if (metodeAmbil !== 'diantar') {
      throw new Error('Voucher gratis ongkir hanya berlaku untuk pengiriman diantar.');
    }
    diskon = Math.round(biayaAntar);
    ongkirGratis = true;
  }

  if (!ongkirGratis && diskon > itemsSubtotal) {
    diskon = itemsSubtotal;
  }

  return { diskon: diskon, voucher: v, ongkirGratis: ongkirGratis };
}

function handleCekVoucher_(data) {
  var kode = String(data.kode_voucher || '');
  var noHp = String(data.no_hp || '');
  var items = data.items || [];
  var metodeAmbil = String(data.metode_ambil || 'ambil_di_toko');

  var produkRows = readAll_('PRODUK');
  var prodMap = {};
  produkRows.forEach(function (p) { prodMap[String(p.kode)] = p; });

  var settings = getSettingsMap_();
  var subtotal = 0;
  var itemSubtotals = {};
  items.forEach(function (it) {
    var p = prodMap[String(it.kode)];
    if (!p) return;
    var qty = Math.max(1, Math.floor(Number(it.qty) || 1));
    var sub = qty * (Number(p.harga_jual) || 0);
    subtotal += sub;
    itemSubtotals[String(it.kode)] = (itemSubtotals[String(it.kode)] || 0) + sub;
  });

  var biayaAntar = 0;
  if (metodeAmbil === 'diantar') {
    var minFree = Number(settings.minimal_belanja_antar) || 0;
    var ongkir = Number(settings.biaya_antar) || 0;
    biayaAntar = (minFree > 0 && subtotal >= minFree) ? 0 : ongkir;
  }

  var res = evaluateVoucher_(kode, noHp, subtotal, itemSubtotals, metodeAmbil, biayaAntar);
  return {
    kode: res.voucher.kode,
    nama_promo: res.voucher.nama_promo,
    tipe: res.voucher.tipe,
    diskon: res.diskon,
    ongkir_gratis: res.ongkirGratis
  };
}

function handleBuatPesanan_(data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var settings = getSettingsMap_();
    if (String(settings.toko_buka) === 'FALSE') {
      throw new Error('Mohon maaf, toko sedang tutup sementara.');
    }

    var nama = String(data.nama || '').trim();
    if (!nama) throw new Error('Nama lengkap wajib diisi.');
    var noHp = validateIndoPhone_(data.no_hp);
    var metodeAmbil = String(data.metode_ambil || 'ambil_di_toko');
    if (metodeAmbil !== 'ambil_di_toko' && metodeAmbil !== 'diantar') {
      throw new Error('Metode pengambilan tidak valid.');
    }

    var kecamatan = String(data.kecamatan || '').trim();
    var kelurahan = String(data.kelurahan || '').trim();
    var alamatDetail = String(data.alamat || '').trim();
    var rtRw = String(data.rt_rw || '').trim();

    if (String(settings.batasi_surabaya) === 'TRUE') {
      if (SURABAYA_KECAMATAN.indexOf(kecamatan) === -1) {
        throw new Error('Mohon maaf, layanan saat ini khusus warga Kota Surabaya (pilih salah satu dari 31 kecamatan Surabaya).');
      }
    }
    if (metodeAmbil === 'diantar' && (!alamatDetail || !kelurahan)) {
      throw new Error('Kelurahan dan alamat lengkap wajib diisi untuk pengantaran.');
    }

    var items = data.items || [];
    if (!items.length) throw new Error('Keranjang belanja masih kosong.');

    // Cek batas maks 5 pesanan belum bayar per nomor HP
    var existingOrders = readAll_('PESANAN');
    var unpaidCount = 0;
    existingOrders.forEach(function (o) {
      if (normalizePhone_(o.no_hp) === noHp && (o.status === 'Menunggu Pembayaran' || o.status === 'Menunggu Verifikasi')) {
        unpaidCount++;
      }
    });
    if (unpaidCount >= 5) {
      throw new Error('Batas maksimal 5 pesanan belum dibayar untuk nomor WhatsApp ini. Selesaikan pembayaran terlebih dahulu.');
    }

    var produkRows = readAll_('PRODUK');
    var prodMap = {};
    produkRows.forEach(function (p) { prodMap[String(p.kode)] = p; });

    var detailLines = [];
    var subtotalPesanan = 0;
    var itemSubtotals = {};

    for (var i = 0; i < items.length; i++) {
      var reqItem = items[i];
      var kode = String(reqItem.kode || '');
      var qty = Math.floor(Number(reqItem.qty) || 0);
      if (qty < 1) throw new Error('Jumlah barang minimal 1.');
      var prod = prodMap[kode];
      if (!prod || String(prod.tampil) !== 'TRUE') {
        throw new Error('Produk ' + kode + ' tidak tersedia.');
      }
      var stokSaatIni = Number(prod.stok) || 0;
      if (stokSaatIni < qty) {
        throw new Error('Stok "' + prod.nama + '" tidak mencukupi (tersisa ' + stokSaatIni + ').');
      }

      var hargaJual = Math.max(0, Number(prod.harga_jual) || 0);
      var jasaPerUnit = computeProductFeePerUnit_(prod);
      var subtotal = qty * hargaJual;
      var jasaTotal = qty * jasaPerUnit;
      var hakMitra = subtotal - jasaTotal;

      subtotalPesanan += subtotal;
      itemSubtotals[kode] = (itemSubtotals[kode] || 0) + subtotal;
      detailLines.push({
        kode: kode,
        nama: prod.nama,
        id_mitra: prod.id_mitra,
        qty: qty,
        harga_jual: hargaJual,
        jasa_pkk_per_unit: jasaPerUnit,
        subtotal: subtotal,
        jasa_pkk_total: jasaTotal,
        hak_mitra: hakMitra
      });
    }

    var biayaAntar = 0;
    if (metodeAmbil === 'diantar') {
      var minFree = Number(settings.minimal_belanja_antar) || 0;
      var ongkir = Number(settings.biaya_antar) || 0;
      biayaAntar = (minFree > 0 && subtotalPesanan >= minFree) ? 0 : ongkir;
    }

    var diskon = 0;
    var kodeVoucher = String(data.kode_voucher || '').trim().toUpperCase();
    var voucherObj = null;
    if (kodeVoucher) {
      var vRes = evaluateVoucher_(kodeVoucher, noHp, subtotalPesanan, itemSubtotals, metodeAmbil, biayaAntar);
      diskon = vRes.diskon;
      voucherObj = vRes.voucher;
      if (vRes.ongkirGratis) {
        biayaAntar = 0;
        diskon = 0; // dicatat sebagai subsidi ongkir atau diskon sesuai tipe
        // Catatan: jika gratis_antar, potongan ongkir dicatat di PEMAKAIAN_VOUCHER agar terpantau subsidinya
      }
    }

    var metodeBayar = String(data.metode_bayar || 'qris') === 'tunai' ? 'tunai' : 'qris';
    var kodeUnik = 0;
    if (metodeBayar === 'qris' && String(settings.kode_unik_qris) === 'TRUE') {
      kodeUnik = Math.floor(Math.random() * 99) + 1;
    }

    var totalBayar = Math.max(0, subtotalPesanan - diskon + biayaAntar + kodeUnik);

    // Simpan / perbarui data pelanggan
    var pelangganRows = readAll_('PELANGGAN');
    var pel = null;
    for (var pIdx = 0; pIdx < pelangganRows.length; pIdx++) {
      if (normalizePhone_(pelangganRows[pIdx].no_hp) === noHp) {
        pel = pelangganRows[pIdx];
        break;
      }
    }
    var idPelanggan = pel ? pel.id : 'PLG-' + Date.now();
    if (pel) {
      pel.nama = nama;
      pel.kecamatan = kecamatan;
      pel.kelurahan = kelurahan;
      pel.alamat = alamatDetail;
      pel.rt_rw = rtRw;
      updateRowObj_('PELANGGAN', pel._rowIndex, pel);
    } else {
      appendRowObj_('PELANGGAN', {
        id: idPelanggan,
        nama: nama,
        no_hp: noHp,
        kecamatan: kecamatan,
        kelurahan: kelurahan,
        alamat: alamatDetail,
        rt_rw: rtRw,
        dibuat_pada: nowIso_(),
        total_belanja: 0
      });
    }

    var idPesanan = 'AMP-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyMMdd') + '-' + Utilities.getUuid().replace(/-/g, '').substring(0, 6).toUpperCase();
    var alamatGabung = [alamatDetail, rtRw ? 'RT/RW ' + rtRw : '', kelurahan, kecamatan].filter(Boolean).join(', ');
    var catatan = String(data.catatan || '').trim();
    if (kodeUnik > 0) {
      catatan = (catatan ? catatan + ' | ' : '') + 'Kode unik QRIS: Rp' + kodeUnik;
    }

    appendRowObj_('PESANAN', {
      id_pesanan: idPesanan,
      tanggal: nowIso_(),
      id_pelanggan: idPelanggan,
      nama: nama,
      no_hp: noHp,
      alamat: alamatGabung || 'Ambil di Toko PKK Kelurahan Ampel',
      metode_ambil: metodeAmbil,
      subtotal: subtotalPesanan,
      kode_voucher: kodeVoucher,
      diskon: diskon,
      biaya_antar: biayaAntar,
      total_bayar: totalBayar,
      metode_bayar: metodeBayar,
      status: 'Menunggu Pembayaran',
      bukti_bayar_url: '',
      diverifikasi_oleh: '',
      catatan: catatan
    });

    detailLines.forEach(function (dl) {
      appendRowObj_('PESANAN_DETAIL', {
        id_pesanan: idPesanan,
        kode: dl.kode,
        nama: dl.nama,
        id_mitra: dl.id_mitra,
        qty: dl.qty,
        harga_jual: dl.harga_jual,
        jasa_pkk_per_unit: dl.jasa_pkk_per_unit,
        subtotal: dl.subtotal,
        jasa_pkk_total: dl.jasa_pkk_total,
        hak_mitra: dl.hak_mitra,
        status_setor: 'belum',
        id_setoran: ''
      });
    });

    if (voucherObj) {
      voucherObj.terpakai = (Number(voucherObj.terpakai) || 0) + 1;
      updateRowObj_('VOUCHER', voucherObj._rowIndex, voucherObj);
      appendRowObj_('PEMAKAIAN_VOUCHER', {
        kode: voucherObj.kode,
        id_pesanan: idPesanan,
        no_hp: noHp,
        potongan: voucherObj.tipe === 'gratis_antar' ? (Number(settings.biaya_antar) || 0) : diskon,
        tanggal: nowIso_()
      });
    }

    syncProductStocks_();
    invalidatePublicCache_();

    return {
      id_pesanan: idPesanan,
      total_bayar: totalBayar,
      kode_unik: kodeUnik,
      status: 'Menunggu Pembayaran',
      metode_bayar: metodeBayar
    };
  } finally {
    lock.releaseLock();
  }
}

function handleUnggahBuktiBayar_(data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var idPesanan = String(data.id_pesanan || '').trim();
    var pesananRows = readAll_('PESANAN');
    var order = null;
    for (var i = 0; i < pesananRows.length; i++) {
      if (String(pesananRows[i].id_pesanan) === idPesanan) {
        order = pesananRows[i];
        break;
      }
    }
    if (!order) throw new Error('Pesanan tidak ditemukan.');
    if (order.status === 'Dibatalkan' || order.status === 'Kadaluarsa') {
      throw new Error('Pesanan sudah dibatalkan atau kadaluarsa.');
    }

    var buktiUrl = order.bukti_bayar_url;
    if (data.gambar_base64) {
      buktiUrl = saveBase64ToDrive_(data.gambar_base64, 'bukti_' + idPesanan);
    }

    order.bukti_bayar_url = buktiUrl;
    if (order.status === 'Menunggu Pembayaran') {
      order.status = 'Menunggu Verifikasi';
    }
    updateRowObj_('PESANAN', order._rowIndex, order);
    return { id_pesanan: idPesanan, status: order.status, bukti_bayar_url: buktiUrl };
  } finally {
    lock.releaseLock();
  }
}

function publicOrder_(o) {
  var nama = String(o.nama || '').trim();
  var hp = String(o.no_hp || '');
  return {
    id_pesanan: o.id_pesanan,
    tanggal: o.tanggal,
    nama: nama.split(' ')[0] || nama,
    no_hp: hp.length > 4 ? hp.substring(0, 4) + '****' + hp.substring(hp.length - 3) : hp,
    metode_ambil: o.metode_ambil,
    subtotal: o.subtotal,
    kode_voucher: o.kode_voucher,
    diskon: o.diskon,
    biaya_antar: o.biaya_antar,
    total_bayar: o.total_bayar,
    metode_bayar: o.metode_bayar,
    status: o.status,
    bukti_bayar_url: o.bukti_bayar_url ? 'terunggah' : ''
  };
}

function publicDetail_(d) {
  return {
    id_pesanan: d.id_pesanan,
    kode: d.kode,
    nama: d.nama,
    qty: d.qty,
    harga_jual: d.harga_jual,
    subtotal: d.subtotal
  };
}

function handleLacakPesanan_(data) {
  var idPesanan = String(data.id_pesanan || '').trim();
  var pesananRows = readAll_('PESANAN');
  var order = null;
  for (var i = 0; i < pesananRows.length; i++) {
    if (String(pesananRows[i].id_pesanan) === idPesanan) {
      order = pesananRows[i];
      break;
    }
  }
  if (!order) throw new Error('Nomor pesanan "' + idPesanan + '" tidak ditemukan.');
  var details = readAll_('PESANAN_DETAIL').filter(function (d) {
    return String(d.id_pesanan) === idPesanan;
  });
  return { pesanan: publicOrder_(order), detail: details.map(publicDetail_) };
}

function handlePesananSaya_(data) {
  var noHp = validateIndoPhone_(data.no_hp);
  var pesananRows = readAll_('PESANAN').filter(function (o) {
    return normalizePhone_(o.no_hp) === noHp;
  }).sort(function (a, b) {
    return new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime();
  });
  var details = readAll_('PESANAN_DETAIL');
  return pesananRows.map(function (o) {
    return {
      pesanan: publicOrder_(o),
      detail: details.filter(function (d) { return String(d.id_pesanan) === String(o.id_pesanan); }).map(publicDetail_)
    };
  });
}

/* ============================================================================
 * ENDPOINT OPERATOR & SUPER ADMIN
 * ============================================================================ */

function handleGetAdminData_(session) {
  var result = {
    pengaturan: getSettingsMap_(),
    menu: readAll_('MENU'),
    mitra: readAll_('MITRA'),
    kategori: readAll_('KATEGORI'),
    produk: readAll_('PRODUK'),
    stok_masuk: readAll_('STOK_MASUK'),
    stok_keluar_lain: readAll_('STOK_KELUAR_LAIN'),
    pesanan: readAll_('PESANAN'),
    pesanan_detail: readAll_('PESANAN_DETAIL'),
    voucher: readAll_('VOUCHER'),
    pemakaian_voucher: readAll_('PEMAKAIAN_VOUCHER'),
    setoran_mitra: readAll_('SETORAN_MITRA'),
    kas: readAll_('KAS'),
    inventaris: readAll_('INVENTARIS'),
    pelanggan: readAll_('PELANGGAN')
  };
  if (session.peran === 'superadmin') {
    result.pengguna = readAll_('PENGGUNA').map(function (u) {
      return {
        id: u.id,
        username: u.username,
        nama: u.nama,
        no_hp: u.no_hp,
        peran: u.peran,
        aktif: u.aktif,
        dibuat_pada: u.dibuat_pada,
        login_terakhir: u.login_terakhir
      };
    });
    result.log = readAll_('LOG').slice(-200).reverse();
  }
  return result;
}

function recordOrderToKasIfPaid_(order, detailRows, operatorUsername) {
  var totalJasa = 0;
  detailRows.forEach(function (d) {
    totalJasa += Number(d.jasa_pkk_total) || 0;
  });
  if (totalJasa > 0) {
    appendKasEntry_('Jasa PKK Pesanan ' + order.id_pesanan, 'jasa_pkk', totalJasa, 0, order.id_pesanan, operatorUsername);
  }
  var ongkir = Number(order.biaya_antar) || 0;
  if (ongkir > 0) {
    appendKasEntry_('Ongkos Antar ' + order.id_pesanan, 'ongkir', ongkir, 0, order.id_pesanan, operatorUsername);
  }
  var diskon = Number(order.diskon) || 0;
  if (diskon > 0) {
    appendKasEntry_('Subsidi Voucher ' + order.kode_voucher + ' (' + order.id_pesanan + ')', 'subsidi_voucher', 0, diskon, order.id_pesanan, operatorUsername);
  }
  // Kode unik QRIS dicatat sebagai pendapatan kas kategori "lainnya"
  var matchUnik = String(order.catatan || '').match(/Kode unik QRIS:\s*Rp(\d+)/);
  if (matchUnik && Number(matchUnik[1]) > 0) {
    appendKasEntry_('Kode Unik QRIS ' + order.id_pesanan, 'lainnya', Number(matchUnik[1]), 0, order.id_pesanan, operatorUsername);
  }
}

function handleVerifikasiBayar_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var idPesanan = String(data.id_pesanan || '');
    var pesananRows = readAll_('PESANAN');
    var order = null;
    for (var i = 0; i < pesananRows.length; i++) {
      if (String(pesananRows[i].id_pesanan) === idPesanan) {
        order = pesananRows[i];
        break;
      }
    }
    if (!order) throw new Error('Pesanan tidak ditemukan.');
    if (order.status !== 'Menunggu Pembayaran' && order.status !== 'Menunggu Verifikasi') {
      throw new Error('Pesanan sudah berstatus ' + order.status + '.');
    }

    order.status = 'Dibayar';
    order.diverifikasi_oleh = session.username;
    updateRowObj_('PESANAN', order._rowIndex, order);

    var details = readAll_('PESANAN_DETAIL').filter(function (d) {
      return String(d.id_pesanan) === idPesanan;
    });
    recordOrderToKasIfPaid_(order, details, session.username);

    // Tambah total_belanja pelanggan
    var pelangganRows = readAll_('PELANGGAN');
    for (var p = 0; p < pelangganRows.length; p++) {
      if (String(pelangganRows[p].id) === String(order.id_pelanggan)) {
        pelangganRows[p].total_belanja = (Number(pelangganRows[p].total_belanja) || 0) + (Number(order.total_bayar) || 0);
        updateRowObj_('PELANGGAN', pelangganRows[p]._rowIndex, pelangganRows[p]);
        break;
      }
    }

    writeLog_(session.username, 'VERIFIKASI_BAYAR', 'Verifikasi pembayaran ' + idPesanan);
    invalidatePublicCache_();
    return { id_pesanan: idPesanan, status: 'Dibayar' };
  } finally {
    lock.releaseLock();
  }
}

function handleUbahStatusPesanan_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var idPesanan = String(data.id_pesanan || '');
    var statusBaru = String(data.status || '');
    var allowed = ['Diproses', 'Siap Diambil', 'Sedang Diantar', 'Selesai'];
    if (allowed.indexOf(statusBaru) === -1) {
      throw new Error('Status tidak valid.');
    }
    var pesananRows = readAll_('PESANAN');
    var order = null;
    for (var i = 0; i < pesananRows.length; i++) {
      if (String(pesananRows[i].id_pesanan) === idPesanan) {
        order = pesananRows[i];
        break;
      }
    }
    if (!order) throw new Error('Pesanan tidak ditemukan.');
    order.status = statusBaru;
    updateRowObj_('PESANAN', order._rowIndex, order);
    writeLog_(session.username, 'UBAH_STATUS', idPesanan + ' -> ' + statusBaru);
    return { id_pesanan: idPesanan, status: statusBaru };
  } finally {
    lock.releaseLock();
  }
}

function handleBatalkanPesanan_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var idPesanan = String(data.id_pesanan || '');
    var pesananRows = readAll_('PESANAN');
    var order = null;
    for (var i = 0; i < pesananRows.length; i++) {
      if (String(pesananRows[i].id_pesanan) === idPesanan) {
        order = pesananRows[i];
        break;
      }
    }
    if (!order) throw new Error('Pesanan tidak ditemukan.');
    if (order.status === 'Selesai') throw new Error('Pesanan yang sudah selesai tidak dapat dibatalkan.');
    order.status = 'Dibatalkan';
    updateRowObj_('PESANAN', order._rowIndex, order);
    syncProductStocks_();
    invalidatePublicCache_();
    writeLog_(session.username, 'BATALKAN_PESANAN', idPesanan);
    return { id_pesanan: idPesanan, status: 'Dibatalkan' };
  } finally {
    lock.releaseLock();
  }
}

function handlePosKasir_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var items = data.items || [];
    if (!items.length) throw new Error('Pilih minimal 1 produk.');
    var nama = String(data.nama || 'Pembeli Langsung (Toko)').trim();
    var noHp = data.no_hp ? validateIndoPhone_(data.no_hp) : '08000000000';
    var metodeBayar = String(data.metode_bayar || 'tunai') === 'qris' ? 'qris' : 'tunai';

    var produkRows = readAll_('PRODUK');
    var prodMap = {};
    produkRows.forEach(function (p) { prodMap[String(p.kode)] = p; });

    var subtotalPesanan = 0;
    var detailLines = [];
    items.forEach(function (it) {
      var prod = prodMap[String(it.kode)];
      var qty = Math.floor(Number(it.qty) || 0);
      if (!prod || qty < 1) throw new Error('Item POS tidak valid.');
      if ((Number(prod.stok) || 0) < qty) throw new Error('Stok "' + prod.nama + '" tidak cukup.');
      var harga = Number(prod.harga_jual) || 0;
      var jasaUnit = computeProductFeePerUnit_(prod);
      var sub = qty * harga;
      var jasaTotal = qty * jasaUnit;
      subtotalPesanan += sub;
      detailLines.push({
        kode: prod.kode,
        nama: prod.nama,
        id_mitra: prod.id_mitra,
        qty: qty,
        harga_jual: harga,
        jasa_pkk_per_unit: jasaUnit,
        subtotal: sub,
        jasa_pkk_total: jasaTotal,
        hak_mitra: sub - jasaTotal
      });
    });

    var idPesanan = 'POS-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyMMddHHmm') + '-' + Math.floor(Math.random() * 900 + 100);
    var orderObj = {
      id_pesanan: idPesanan,
      tanggal: nowIso_(),
      id_pelanggan: 'POS',
      nama: nama,
      no_hp: noHp,
      alamat: 'Transaksi Kasir Toko',
      metode_ambil: 'ambil_di_toko',
      subtotal: subtotalPesanan,
      kode_voucher: '',
      diskon: 0,
      biaya_antar: 0,
      total_bayar: subtotalPesanan,
      metode_bayar: metodeBayar,
      status: 'Selesai',
      bukti_bayar_url: '',
      diverifikasi_oleh: session.username,
      catatan: 'Kasir POS'
    };
    appendRowObj_('PESANAN', orderObj);
    detailLines.forEach(function (dl) {
      appendRowObj_('PESANAN_DETAIL', {
        id_pesanan: idPesanan,
        kode: dl.kode,
        nama: dl.nama,
        id_mitra: dl.id_mitra,
        qty: dl.qty,
        harga_jual: dl.harga_jual,
        jasa_pkk_per_unit: dl.jasa_pkk_per_unit,
        subtotal: dl.subtotal,
        jasa_pkk_total: dl.jasa_pkk_total,
        hak_mitra: dl.hak_mitra,
        status_setor: 'belum',
        id_setoran: ''
      });
    });

    recordOrderToKasIfPaid_(orderObj, detailLines, session.username);
    syncProductStocks_();
    invalidatePublicCache_();
    writeLog_(session.username, 'POS_KASIR', idPesanan + ' total Rp' + subtotalPesanan);
    return { id_pesanan: idPesanan, total_bayar: subtotalPesanan };
  } finally {
    lock.releaseLock();
  }
}

function handleTambahStokMasuk_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var kode = String(data.kode || '');
    var jumlah = Math.floor(Number(data.jumlah) || 0);
    if (!kode || jumlah < 1) throw new Error('Produk dan jumlah masuk (minimal 1) wajib diisi.');
    var produkRows = readAll_('PRODUK');
    var prod = null;
    for (var i = 0; i < produkRows.length; i++) {
      if (String(produkRows[i].kode) === kode) { prod = produkRows[i]; break; }
    }
    if (!prod) throw new Error('Produk tidak ditemukan.');

    appendRowObj_('STOK_MASUK', {
      id: 'SM-' + Date.now(),
      tanggal: nowIso_(),
      kode: kode,
      id_mitra: prod.id_mitra,
      jumlah: jumlah,
      keterangan: String(data.keterangan || 'Titipan baru'),
      dicatat_oleh: session.username
    });
    syncProductStocks_();
    invalidatePublicCache_();
    writeLog_(session.username, 'STOK_MASUK', kode + ' +' + jumlah);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function handleTambahStokKeluar_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var kode = String(data.kode || '');
    var jumlah = Math.floor(Number(data.jumlah) || 0);
    var alasan = String(data.alasan || 'koreksi');
    if (!kode || jumlah < 1) throw new Error('Produk dan jumlah keluar (minimal 1) wajib diisi.');
    appendRowObj_('STOK_KELUAR_LAIN', {
      id: 'SK-' + Date.now(),
      tanggal: nowIso_(),
      kode: kode,
      jumlah: jumlah,
      alasan: alasan,
      keterangan: String(data.keterangan || ''),
      dicatat_oleh: session.username
    });
    syncProductStocks_();
    invalidatePublicCache_();
    writeLog_(session.username, 'STOK_KELUAR_LAIN', kode + ' -' + jumlah + ' (' + alasan + ')');
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function handleSimpanProduk_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var kode = String(data.kode || '').trim().toUpperCase();
    var nama = String(data.nama || '').trim();
    if (!kode || !nama) throw new Error('Kode dan nama produk wajib diisi.');
    var harga = Math.max(0, Number(data.harga_jual) || 0);
    var jasaNilai = Math.max(0, Number(data.jasa_pkk_nilai) || 0);
    var fotoUrl = String(data.foto_url || '');
    if (data.gambar_base64) {
      fotoUrl = saveBase64ToDrive_(data.gambar_base64, 'produk_' + kode);
    }

    var rows = readAll_('PRODUK');
    var existing = null;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].kode).toUpperCase() === kode) { existing = rows[i]; break; }
    }
    var obj = {
      kode: kode,
      nama: nama,
      id_mitra: String(data.id_mitra || ''),
      id_kategori: String(data.id_kategori || ''),
      satuan: String(data.satuan || 'pcs'),
      harga_jual: harga,
      jasa_pkk_tipe: String(data.jasa_pkk_tipe || 'nominal'),
      jasa_pkk_nilai: jasaNilai,
      stok: existing ? Number(existing.stok) : (Number(data.stok_awal) || 0),
      stok_minimum: Math.max(0, Number(data.stok_minimum) || 2),
      foto_url: fotoUrl,
      deskripsi: String(data.deskripsi || ''),
      tampil: String(data.tampil) === 'FALSE' ? 'FALSE' : 'TRUE',
      dibuat_pada: existing ? existing.dibuat_pada : nowIso_()
    };
    if (existing) {
      updateRowObj_('PRODUK', existing._rowIndex, obj);
      writeLog_(session.username, 'EDIT_PRODUK', kode + ' ' + nama);
    } else {
      appendRowObj_('PRODUK', obj);
      if ((Number(data.stok_awal) || 0) > 0) {
        appendRowObj_('STOK_MASUK', {
          id: 'SM-' + Date.now(),
          tanggal: nowIso_(),
          kode: kode,
          id_mitra: obj.id_mitra,
          jumlah: Number(data.stok_awal),
          keterangan: 'Stok awal produk baru',
          dicatat_oleh: session.username
        });
      }
      writeLog_(session.username, 'TAMBAH_PRODUK', kode + ' ' + nama);
    }
    syncProductStocks_();
    invalidatePublicCache_();
    return obj;
  } finally {
    lock.releaseLock();
  }
}

function handleSimpanMitra_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var idMitra = String(data.id_mitra || ('MTR-' + Date.now())).trim();
    var nama = String(data.nama || '').trim();
    if (!nama) throw new Error('Nama Mitra wajib diisi.');
    var rows = readAll_('MITRA');
    var existing = null;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].id_mitra) === idMitra) { existing = rows[i]; break; }
    }
    var obj = {
      id_mitra: idMitra,
      nama: nama,
      no_hp: String(data.no_hp || ''),
      alamat_produksi: String(data.alamat_produksi || ''),
      rw: String(data.rw || ''),
      kecamatan: String(data.kecamatan || 'Semampir'),
      bank_ewallet: String(data.bank_ewallet || ''),
      no_rekening: String(data.no_rekening || ''),
      atas_nama: String(data.atas_nama || ''),
      aktif: String(data.aktif) === 'FALSE' ? 'FALSE' : 'TRUE'
    };
    if (existing) {
      updateRowObj_('MITRA', existing._rowIndex, obj);
      writeLog_(session.username, 'EDIT_MITRA', idMitra + ' ' + nama);
    } else {
      appendRowObj_('MITRA', obj);
      writeLog_(session.username, 'TAMBAH_MITRA', idMitra + ' ' + nama);
    }
    return obj;
  } finally {
    lock.releaseLock();
  }
}

function handleCatatSetoranMitra_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var idMitra = String(data.id_mitra || '');
    if (!idMitra) throw new Error('Pilih mitra terlebih dahulu.');
    var pesananRows = readAll_('PESANAN');
    var selesaiSet = {};
    pesananRows.forEach(function (p) {
      if (p.status === 'Selesai') selesaiSet[String(p.id_pesanan)] = true;
    });

    var detailRows = readAll_('PESANAN_DETAIL');
    var targetRows = detailRows.filter(function (d) {
      return String(d.id_mitra) === idMitra &&
        String(d.status_setor) === 'belum' &&
        selesaiSet[String(d.id_pesanan)];
    });

    if (!targetRows.length) {
      throw new Error('Tidak ada tagihan hak mitra yang siap disetor.');
    }

    var totalPenjualan = 0;
    var totalJasa = 0;
    var totalDibayar = 0;
    targetRows.forEach(function (d) {
      totalPenjualan += Number(d.subtotal) || 0;
      totalJasa += Number(d.jasa_pkk_total) || 0;
      totalDibayar += Number(d.hak_mitra) || 0;
    });

    var buktiUrl = String(data.bukti_url || '');
    if (data.gambar_base64) {
      buktiUrl = saveBase64ToDrive_(data.gambar_base64, 'setoran_' + idMitra);
    }

    var idSetoran = 'STR-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyMMddHHmmss');
    appendRowObj_('SETORAN_MITRA', {
      id_setoran: idSetoran,
      tanggal: nowIso_(),
      id_mitra: idMitra,
      periode_dari: String(data.periode_dari || ''),
      periode_sampai: String(data.periode_sampai || ''),
      total_penjualan: totalPenjualan,
      total_jasa_pkk: totalJasa,
      total_dibayar: totalDibayar,
      metode: String(data.metode || 'Transfer Bank/E-Wallet'),
      bukti_url: buktiUrl,
      dicatat_oleh: session.username
    });

    targetRows.forEach(function (d) {
      d.status_setor = 'sudah';
      d.id_setoran = idSetoran;
      updateRowObj_('PESANAN_DETAIL', d._rowIndex, d);
    });

    writeLog_(session.username, 'SETOR_MITRA', idSetoran + ' ke ' + idMitra + ' sebesar Rp' + totalDibayar);
    return { id_setoran: idSetoran, total_dibayar: totalDibayar };
  } finally {
    lock.releaseLock();
  }
}

function handleTambahKasOperasional_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var uraian = String(data.uraian || '').trim();
    var nominal = Math.round(Number(data.nominal) || 0);
    var jenis = String(data.jenis || 'kredit'); // kredit (keluar) atau debet (masuk)
    var kategori = String(data.kategori || 'operasional');
    if (!uraian || nominal < 1) throw new Error('Uraian dan nominal wajib diisi.');
    var saldo = appendKasEntry_(
      uraian,
      kategori,
      jenis === 'debet' ? nominal : 0,
      jenis === 'kredit' ? nominal : 0,
      String(data.ref || ''),
      session.username
    );
    writeLog_(session.username, 'KAS_MANUAL', uraian + ' Rp' + nominal);
    return { saldo: saldo };
  } finally {
    lock.releaseLock();
  }
}

function handleSimpanInventaris_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var id = String(data.id || ('INV-' + Date.now()));
    var nama = String(data.nama_aset || '').trim();
    if (!nama) throw new Error('Nama aset toko wajib diisi.');
    var rows = readAll_('INVENTARIS');
    var existing = null;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].id) === id) { existing = rows[i]; break; }
    }
    var obj = {
      id: id,
      nama_aset: nama,
      tanggal_beli: String(data.tanggal_beli || ''),
      jumlah: Math.max(0, Number(data.jumlah) || 0),
      baik: Math.max(0, Number(data.baik) || 0),
      rusak_ringan: Math.max(0, Number(data.rusak_ringan) || 0),
      rusak_berat: Math.max(0, Number(data.rusak_berat) || 0),
      harga: Math.max(0, Number(data.harga) || 0),
      keterangan: String(data.keterangan || '')
    };
    if (existing) {
      updateRowObj_('INVENTARIS', existing._rowIndex, obj);
    } else {
      appendRowObj_('INVENTARIS', obj);
    }
    writeLog_(session.username, 'INVENTARIS', id + ' ' + nama);
    return obj;
  } finally {
    lock.releaseLock();
  }
}

function handleUnggahGambar_(session, data) {
  var url = saveBase64ToDrive_(data.gambar_base64, String(data.prefix || 'img'));
  writeLog_(session.username, 'UNGGAH_GAMBAR', url);
  return { url: url };
}

function handleDaftarGambarDrive_() {
  var rootFolder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
  var items = [];
  var seen = {};

  function collectFromFolder(folder, prefix) {
    var files = folder.getFiles();
    while (files.hasNext() && items.length < 60) {
      var file = files.next();
      var mime = String(file.getMimeType() || '');
      if (mime.indexOf('image/') !== 0) continue;
      var fid = file.getId();
      if (seen[fid]) continue;
      seen[fid] = true;
      try {
        if (file.getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK) {
          file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        }
      } catch (e) {}
      items.push({
        id: fid,
        name: prefix ? (prefix + ' / ' + file.getName()) : file.getName(),
        url: 'https://lh3.googleusercontent.com/d/' + fid + '=w800',
        updatedAt: file.getLastUpdated().toISOString()
      });
    }
  }

  collectFromFolder(rootFolder, '');
  var subfolders = rootFolder.getFolders();
  while (subfolders.hasNext() && items.length < 60) {
    var sub = subfolders.next();
    collectFromFolder(sub, sub.getName());
  }

  items.sort(function (a, b) {
    return a.updatedAt < b.updatedAt ? 1 : -1;
  });
  return items;
}

/* ============================================================================
 * ENDPOINT KHUSUS SUPER ADMIN
 * ============================================================================ */

function handleSimpanPengaturan_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (data.logo_base64) {
      data.logo_url = saveBase64ToDrive_(data.logo_base64, 'logo_toko');
      delete data.logo_base64;
    }
    if (data.banner_base64) {
      data.banner_url = saveBase64ToDrive_(data.banner_base64, 'banner_toko');
      delete data.banner_base64;
    }
    Object.keys(data).forEach(function (k) {
      if (data[k] !== undefined && data[k] !== null) {
        setSetting_(k, String(data[k]));
      }
    });
    invalidatePublicCache_();
    writeLog_(session.username, 'PENGATURAN', 'Memperbarui pengaturan toko');
    return getSettingsMap_();
  } finally {
    lock.releaseLock();
  }
}

function handleSimpanMenu_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var items = data.menus || [];
    var sheet = getSheet_('MENU');
    if (sheet.getLastRow() > 1) {
      sheet.deleteRows(2, sheet.getLastRow() - 1);
    }
    items.forEach(function (m) {
      appendRowObj_('MENU', {
        id_menu: m.id_menu,
        label: m.label,
        ikon: m.ikon,
        peran: m.peran,
        tampil: String(m.tampil) === 'FALSE' ? 'FALSE' : 'TRUE',
        urutan: Number(m.urutan) || 1
      });
    });
    invalidatePublicCache_();
    writeLog_(session.username, 'KELOLA_MENU', 'Memperbarui susunan menu (' + items.length + ' item)');
    return readAll_('MENU');
  } finally {
    lock.releaseLock();
  }
}

function handleSimpanPengguna_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var id = String(data.id || '');
    var username = String(data.username || '').trim().toLowerCase();
    var nama = String(data.nama || '').trim();
    if (!username || !nama) throw new Error('Username dan nama wajib diisi.');
    var rows = readAll_('PENGGUNA');
    var existing = null;
    for (var i = 0; i < rows.length; i++) {
      if (id && String(rows[i].id) === id) existing = rows[i];
      if (!id && String(rows[i].username).toLowerCase() === username) {
        throw new Error('Username "' + username + '" sudah dipakai.');
      }
    }
    if (existing) {
      existing.nama = nama;
      existing.no_hp = String(data.no_hp || '');
      existing.peran = String(data.peran || 'operator') === 'superadmin' ? 'superadmin' : 'operator';
      existing.aktif = String(data.aktif) === 'FALSE' ? 'FALSE' : 'TRUE';
      updateRowObj_('PENGGUNA', existing._rowIndex, existing);
      writeLog_(session.username, 'EDIT_PENGGUNA', username);
      return { id: existing.id, username: existing.username };
    } else {
      var password = String(data.password || 'ampel2026');
      var salt = randomToken_(16);
      var newId = 'USR-' + Date.now();
      appendRowObj_('PENGGUNA', {
        id: newId,
        username: username,
        nama: nama,
        no_hp: String(data.no_hp || ''),
        peran: String(data.peran || 'operator') === 'superadmin' ? 'superadmin' : 'operator',
        password_hash: sha256_(salt + ':' + password),
        salt: salt,
        aktif: 'TRUE',
        dibuat_pada: nowIso_(),
        login_terakhir: ''
      });
      writeLog_(session.username, 'TAMBAH_PENGGUNA', username);
      return { id: newId, username: username };
    }
  } finally {
    lock.releaseLock();
  }
}

function handleResetPasswordPengguna_(session, data) {
  var id = String(data.id || '');
  var passwordBaru = String(data.password_baru || 'ampel2026');
  var rows = readAll_('PENGGUNA');
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === id) {
      var salt = randomToken_(16);
      rows[i].salt = salt;
      rows[i].password_hash = sha256_(salt + ':' + passwordBaru);
      rows[i].login_terakhir = ''; // wajib ganti saat login
      updateRowObj_('PENGGUNA', rows[i]._rowIndex, rows[i]);
      writeLog_(session.username, 'RESET_PASSWORD', rows[i].username);
      return { reset: true };
    }
  }
  throw new Error('Pengguna tidak ditemukan.');
}

function handleSimpanVoucher_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var kode = String(data.kode || '').trim().toUpperCase();
    if (!kode) throw new Error('Kode voucher wajib diisi.');
    var rows = readAll_('VOUCHER');
    var existing = null;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].kode).toUpperCase() === kode) { existing = rows[i]; break; }
    }
    var obj = {
      kode: kode,
      nama_promo: String(data.nama_promo || kode),
      tipe: String(data.tipe || 'nominal'),
      nilai: Math.max(0, Number(data.nilai) || 0),
      maks_potongan: Math.max(0, Number(data.maks_potongan) || 0),
      minimal_belanja: Math.max(0, Number(data.minimal_belanja) || 0),
      kuota: Math.max(0, Number(data.kuota) || 0),
      terpakai: existing ? Number(existing.terpakai) : 0,
      maks_per_pelanggan: Math.max(0, Number(data.maks_per_pelanggan) || 1),
      berlaku_mulai: String(data.berlaku_mulai || ''),
      berlaku_sampai: String(data.berlaku_sampai || ''),
      khusus_produk: String(data.khusus_produk || ''),
      aktif: String(data.aktif) === 'FALSE' ? 'FALSE' : 'TRUE',
      tampil_di_beranda: String(data.tampil_di_beranda) === 'TRUE' ? 'TRUE' : 'FALSE'
    };
    if (existing) {
      updateRowObj_('VOUCHER', existing._rowIndex, obj);
    } else {
      appendRowObj_('VOUCHER', obj);
    }
    invalidatePublicCache_();
    writeLog_(session.username, 'VOUCHER', kode);
    return obj;
  } finally {
    lock.releaseLock();
  }
}

function handleSimpanQris_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var payload = String(data.qris_payload || '').trim();
    if (!payload || payload.indexOf('000201') !== 0 || payload.indexOf('5802ID') === -1) {
      throw new Error('Payload QRIS tidak valid (harus diawali 000201 dan berisi tag 5802ID).');
    }
    var qrisUrl = String(data.qris_gambar_url || '');
    if (data.qris_base64) {
      qrisUrl = saveBase64ToDrive_(data.qris_base64, 'qris_statis');
    }
    setSetting_('qris_payload', payload);
    setSetting_('qris_nama_merchant', String(data.qris_nama_merchant || 'TOKO PKK AMPEL'));
    if (qrisUrl) setSetting_('qris_gambar_url', qrisUrl);
    if (data.kode_unik_qris !== undefined) {
      setSetting_('kode_unik_qris', String(data.kode_unik_qris) === 'FALSE' ? 'FALSE' : 'TRUE');
    }
    invalidatePublicCache_();
    writeLog_(session.username, 'SIMPAN_QRIS', 'Merchant: ' + (data.qris_nama_merchant || ''));
    return getSettingsMap_();
  } finally {
    lock.releaseLock();
  }
}

function handleSetSaldoAwalKas_(session, data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var kasRows = readAll_('KAS');
    if (kasRows.length > 0) {
      throw new Error('Saldo awal hanya dapat diisi saat buku kas masih kosong.');
    }
    var saldoAwal = Math.max(0, Math.round(Number(data.saldo_awal) || 0));
    appendKasEntry_('Saldo Awal Kas Toko PKK Kelurahan Ampel', 'lainnya', saldoAwal, 0, 'SALDO-AWAL', session.username);
    writeLog_(session.username, 'SALDO_AWAL_KAS', 'Rp' + saldoAwal);
    return { saldo: saldoAwal };
  } finally {
    lock.releaseLock();
  }
}

function handleGetLogs_() {
  return readAll_('LOG').slice(-300).reverse();
}

/* ============================================================================
 * TIME-DRIVEN TRIGGER: BATALKAN PESANAN KADALUARSA (> 2 JAM)
 * ============================================================================ */

function cekPesananKadaluarsa() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    var pesananRows = readAll_('PESANAN');
    var batasMs = 2 * 60 * 60 * 1000;
    var now = Date.now();
    var adaPerubahan = false;

    pesananRows.forEach(function (o) {
      if (o.status === 'Menunggu Pembayaran') {
        var t = new Date(o.tanggal).getTime();
        if (!isNaN(t) && (now - t) > batasMs) {
          o.status = 'Kadaluarsa';
          updateRowObj_('PESANAN', o._rowIndex, o);
          writeLog_('sistem', 'PESANAN_KADALUARSA', o.id_pesanan + ' dibatalkan otomatis (>2 jam)');
          adaPerubahan = true;
        }
      }
    });

    if (adaPerubahan) {
      syncProductStocks_();
      invalidatePublicCache_();
    }
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * FUNGSI SETUP AWAL (JALANKAN SEKALI DARI EDITOR APPS SCRIPT)
 * ============================================================================ */

function setup() {
  var ss = getSpreadsheet_();

  // 1. Buat semua sheet + header jika belum ada
  Object.keys(SHEET_SCHEMAS).forEach(function (sheetName) {
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }
    var headers = SHEET_SCHEMAS[sheetName];
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  });

  // 2. Seed PENGATURAN
  if (readAll_('PENGATURAN').length === 0) {
    var defaultSettings = [
      ['nama_toko', 'Toko PKK Kelurahan Ampel'],
      ['logo_url', ''],
      ['banner_url', ''],
      ['alamat_toko', 'Kantor Kelurahan Ampel, Jl. Pegirian / Kawasan Ampel, Kec. Semampir, Surabaya'],
      ['no_wa_toko', '081234567890'],
      ['qris_payload', ''],
      ['qris_gambar_url', ''],
      ['qris_nama_merchant', 'TOKO PKK KELURAHAN AMPEL'],
      ['kode_unik_qris', 'TRUE'],
      ['batasi_surabaya', 'TRUE'],
      ['biaya_antar', '5000'],
      ['minimal_belanja_antar', '50000'],
      ['jam_buka', '08:00'],
      ['jam_tutup', '17:00'],
      ['toko_buka', 'TRUE'],
      ['warna_utama', '#0F766E'],
      ['teks_banner', 'Produk Asli Warga & UMKM Binaan TP PKK Kelurahan Ampel Surabaya'],
      ['pengumuman', 'Pesan mudah dari rumah, ambil di Balai Kelurahan Ampel atau diantar ke rumah Anda di Surabaya.'],
      ['nama_penandatangan', 'Ketua TP PKK Kelurahan Ampel'],
      ['promo_produk_json', '{}']
    ];
    defaultSettings.forEach(function (pair) {
      appendRowObj_('PENGATURAN', { kunci: pair[0], nilai: pair[1] });
    });
  }

  // 3. Seed MENU
  if (readAll_('MENU').length === 0) {
    var defaultMenus = [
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
      { id_menu: 'sa_log', label: 'Log Aktivitas', ikon: 'History', peran: 'superadmin', tampil: 'TRUE', urutan: 16 }
    ];
    defaultMenus.forEach(function (m) { appendRowObj_('MENU', m); });
  }

  // 4. Seed Super Admin default (superadmin / ampel2026)
  if (readAll_('PENGGUNA').length === 0) {
    var salt = randomToken_(16);
    appendRowObj_('PENGGUNA', {
      id: 'USR-SUPERADMIN',
      username: 'superadmin',
      nama: 'Super Admin TP PKK Ampel',
      no_hp: '081234567890',
      peran: 'superadmin',
      password_hash: sha256_(salt + ':ampel2026'),
      salt: salt,
      aktif: 'TRUE',
      dibuat_pada: nowIso_(),
      login_terakhir: '' // wajib ganti password pada login pertama
    });
  }

  // 5. Seed KATEGORI
  if (readAll_('KATEGORI').length === 0) {
    var cats = [
      { id: 'KAT-1', nama: 'Makanan Ringan', ikon: 'Cookie', urutan: 1, tampil: 'TRUE' },
      { id: 'KAT-2', nama: 'Kue', ikon: 'CakeSlice', urutan: 2, tampil: 'TRUE' },
      { id: 'KAT-3', nama: 'Minuman', ikon: 'Coffee', urutan: 3, tampil: 'TRUE' },
      { id: 'KAT-4', nama: 'Sambal & Bumbu', ikon: 'Flame', urutan: 4, tampil: 'TRUE' },
      { id: 'KAT-5', nama: 'Kerajinan & Suvenir', ikon: 'Gift', urutan: 5, tampil: 'TRUE' }
    ];
    cats.forEach(function (c) { appendRowObj_('KATEGORI', c); });
  }

  // 6. Seed MITRA (RW 2, RW 4, RW 10, RW 14)
  if (readAll_('MITRA').length === 0) {
    var mitras = [
      { id_mitra: 'MTR-RW02', nama: 'UMKM Warga RW 02', no_hp: '', alamat_produksi: 'Kelurahan Ampel RW 02', rw: '02', kecamatan: 'Semampir', bank_ewallet: '', no_rekening: '', atas_nama: '', aktif: 'TRUE' },
      { id_mitra: 'MTR-RW04', nama: 'UMKM Warga RW 04', no_hp: '', alamat_produksi: 'Kelurahan Ampel RW 04', rw: '04', kecamatan: 'Semampir', bank_ewallet: '', no_rekening: '', atas_nama: '', aktif: 'TRUE' },
      { id_mitra: 'MTR-RW10', nama: 'Bu Tin (UMKM RW 10)', no_hp: '', alamat_produksi: 'Kelurahan Ampel RW 10', rw: '10', kecamatan: 'Semampir', bank_ewallet: '', no_rekening: '', atas_nama: '', aktif: 'TRUE' },
      { id_mitra: 'MTR-RW14', nama: 'UMKM Warga RW 14', no_hp: '', alamat_produksi: 'Kelurahan Ampel RW 14', rw: '14', kecamatan: 'Semampir', bank_ewallet: '', no_rekening: '', atas_nama: '', aktif: 'TRUE' }
    ];
    mitras.forEach(function (m) { appendRowObj_('MITRA', m); });
  }

  // 7. Seed 20 PRODUK + STOK_MASUK awal
  if (readAll_('PRODUK').length === 0) {
    var seeds = [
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
      ['R0146', 'Kripik Pisang Rica Pedas', 'MTR-RW14', 'KAT-1', 'bungkus', 25000, 2000, 2]
    ];
    seeds.forEach(function (s, idx) {
      appendRowObj_('PRODUK', {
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
        dibuat_pada: nowIso_()
      });
      if (s[7] > 0) {
        appendRowObj_('STOK_MASUK', {
          id: 'SM-SEED-' + (idx + 1),
          tanggal: nowIso_(),
          kode: s[0],
          id_mitra: s[2],
          jumlah: s[7],
          keterangan: 'Saldo stok awal migrasi pembukuan',
          dicatat_oleh: 'setup'
        });
      }
    });
  }

  // 8. Pasang Time-Driven Trigger tiap 15 menit
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function (t) {
    if (t.getHandlerFunction() === 'cekPesananKadaluarsa') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('cekPesananKadaluarsa')
    .timeBased()
    .everyMinutes(15)
    .create();

  writeLog_('setup', 'SETUP_SELESAI', 'Inisialisasi 18 sheet, seed data awal, dan trigger kadaluarsa.');
  invalidatePublicCache_();
}
