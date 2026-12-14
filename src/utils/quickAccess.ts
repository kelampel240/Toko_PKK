import { SessionUser } from '../types';

const QUICK_ACCESS_KEY = 'toko_pkk_ampel_quick_access_v1';

export interface QuickAccessEntry {
  session: SessionUser;
  requirePin: boolean;
  pinSalt: string;
  pinHash: string;
  savedAt: string;
}

async function sha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(text);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (h * 31 + text.charCodeAt(i)) >>> 0;
  }
  return h.toString(16).padStart(64, '0');
}

function randomSalt(len = 16): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

export function getQuickAccessList(): QuickAccessEntry[] {
  try {
    const raw = localStorage.getItem(QUICK_ACCESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as QuickAccessEntry[];
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    const valid = parsed.filter((item) => {
      if (!item?.session?.token || !item?.session?.id_pengguna) return false;
      if (!item.session.kadaluarsa) return true;
      const exp = new Date(item.session.kadaluarsa).getTime();
      return Number.isFinite(exp) ? exp > now : true;
    });
    if (valid.length !== parsed.length) {
      localStorage.setItem(QUICK_ACCESS_KEY, JSON.stringify(valid));
    }
    return valid;
  } catch {
    return [];
  }
}

export async function saveQuickAccess(session: SessionUser, pin?: string): Promise<void> {
  const cleanPin = (pin || '').trim();
  const requirePin = cleanPin.length >= 4;
  const pinSalt = requirePin ? randomSalt(16) : '';
  const pinHash = requirePin ? await sha256Hex(`${pinSalt}:${cleanPin}`) : '';

  const current = getQuickAccessList().filter(
    (item) => item.session.id_pengguna !== session.id_pengguna
  );

  const next: QuickAccessEntry[] = [
    {
      session,
      requirePin,
      pinSalt,
      pinHash,
      savedAt: new Date().toISOString(),
    },
    ...current,
  ].slice(0, 5);

  localStorage.setItem(QUICK_ACCESS_KEY, JSON.stringify(next));
}

export async function verifyQuickAccessPin(idPengguna: string, pin: string): Promise<boolean> {
  const entry = getQuickAccessList().find((item) => item.session.id_pengguna === idPengguna);
  if (!entry) return false;
  if (!entry.requirePin) return true;
  const candidate = await sha256Hex(`${entry.pinSalt}:${pin.trim()}`);
  return candidate === entry.pinHash;
}

export function removeQuickAccess(idPengguna: string): void {
  const next = getQuickAccessList().filter((item) => item.session.id_pengguna !== idPengguna);
  localStorage.setItem(QUICK_ACCESS_KEY, JSON.stringify(next));
}
