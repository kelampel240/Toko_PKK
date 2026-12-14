import { API_URL } from '../config';
import { runLocalAction } from './localEngine';

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export const isRemoteMode = Boolean(API_URL && API_URL.trim().length > 0);

function normalizeSheetBool(val: unknown): string {
  if (val === true || String(val).trim().toUpperCase() === 'TRUE') return 'TRUE';
  if (val === false || String(val).trim().toUpperCase() === 'FALSE') return 'FALSE';
  return String(val ?? '');
}

function normalizeTimeValue(val: unknown): string {
  const s = String(val ?? '');
  if (s.startsWith('1899-12-30T') || s.startsWith('1899-12-31T')) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      return d.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Asia/Jakarta',
      }).replace('.', ':');
    }
  }
  return s;
}

function normalizePayload(action: string, payload: unknown): unknown {
  if (!payload || typeof payload !== 'object') return payload;
  if (action === 'get_public_data' || action === 'get_admin_data') {
    const obj = payload as Record<string, unknown>;
    if (obj.pengaturan && typeof obj.pengaturan === 'object') {
      const p = { ...(obj.pengaturan as Record<string, string>) };
      if (p.toko_buka !== undefined) p.toko_buka = normalizeSheetBool(p.toko_buka);
      if (p.batasi_surabaya !== undefined) p.batasi_surabaya = normalizeSheetBool(p.batasi_surabaya);
      if (p.kode_unik_qris !== undefined) p.kode_unik_qris = normalizeSheetBool(p.kode_unik_qris);
      if (p.jam_buka !== undefined) p.jam_buka = normalizeTimeValue(p.jam_buka);
      if (p.jam_tutup !== undefined) p.jam_tutup = normalizeTimeValue(p.jam_tutup);
      if (p.no_wa_toko && /^8[0-9]{7,13}$/.test(p.no_wa_toko)) {
        p.no_wa_toko = `0${p.no_wa_toko}`;
      }
      obj.pengaturan = p;
    }
    ['kategori', 'produk', 'voucher', 'menu', 'mitra', 'pengguna'].forEach((key) => {
      if (Array.isArray(obj[key])) {
        obj[key] = (obj[key] as Array<Record<string, unknown>>).map((row) => {
          const next = { ...row };
          if ('tampil' in next) next.tampil = normalizeSheetBool(next.tampil);
          if ('aktif' in next) next.aktif = normalizeSheetBool(next.aktif);
          if ('tampil_di_beranda' in next) next.tampil_di_beranda = normalizeSheetBool(next.tampil_di_beranda);
          return next;
        });
      }
    });
  }
  return payload;
}

const DEMO_FLAG_KEY = 'toko_pkk_ampel_demo_active_v1';

export function isDemoToken(token = ''): boolean {
  return token.startsWith('DEMO-');
}

export function isDemoPreviewActive(): boolean {
  try {
    return sessionStorage.getItem(DEMO_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export function setDemoPreviewActive(active: boolean): void {
  try {
    if (active) sessionStorage.setItem(DEMO_FLAG_KEY, '1');
    else sessionStorage.removeItem(DEMO_FLAG_KEY);
  } catch {
    // ignore storage restriction
  }
}

export async function callApi<T = unknown>(
  action: string,
  data: Record<string, unknown> = {},
  token = ''
): Promise<T> {
  if (action === 'demo_login') {
    setDemoPreviewActive(true);
    return runLocalAction<T>(action, token, data);
  }
  if (action === 'login') {
    setDemoPreviewActive(false);
    if (!isRemoteMode) {
      return runLocalAction<T>(action, token, data);
    }
  } else {
    const useLocalForThisCall =
      !isRemoteMode ||
      isDemoToken(token) ||
      (!token && isDemoPreviewActive());
    if (useLocalForThisCall) {
      return runLocalAction<T>(action, token, data);
    }
  }

  const payloadData =
    action === 'get_public_data' ? { ...data, _ts: Date.now() } : data;

  const response = await fetch(API_URL, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({ action, token, data: payloadData }),
  });

  if (!response.ok) {
    throw new Error(`Gagal menghubungi server (${response.status}). Periksa koneksi internet Anda.`);
  }

  const json = (await response.json()) as ApiResponse<T>;
  if (!json.ok) {
    throw new Error(json.error || 'Terjadi kesalahan pada server.');
  }
  return normalizePayload(action, json.data) as T;
}
