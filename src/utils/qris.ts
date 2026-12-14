import QRCode from 'qrcode';

/**
 * Hitung CRC16-CCITT (polinom 0x1021, nilai awal 0xFFFF) sesuai standar EMVCo QRIS.
 */
export function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface EmvTag {
  tag: string;
  length: number;
  value: string;
}

export function parseEmvTags(payload: string): EmvTag[] {
  const tags: EmvTag[] = [];
  let idx = 0;
  while (idx + 4 <= payload.length) {
    const tag = payload.slice(idx, idx + 2);
    const lenStr = payload.slice(idx + 2, idx + 4);
    const length = parseInt(lenStr, 10);
    if (isNaN(length) || length < 0 || idx + 4 + length > payload.length) {
      break;
    }
    const value = payload.slice(idx + 4, idx + 4 + length);
    tags.push({ tag, length, value });
    idx += 4 + length;
  }
  return tags;
}

export interface QrisValidationResult {
  valid: boolean;
  error?: string;
  merchantName: string;
  merchantCity: string;
  countryCode: string;
  crcValid: boolean;
}

export function validasiPayloadQris(payloadRaw: string): QrisValidationResult {
  const payload = String(payloadRaw || '').trim();
  if (!payload.startsWith('000201')) {
    return {
      valid: false,
      error: 'Payload QRIS harus diawali dengan "000201".',
      merchantName: '',
      merchantCity: '',
      countryCode: '',
      crcValid: false,
    };
  }
  if (!payload.includes('5802ID')) {
    return {
      valid: false,
      error: 'Payload QRIS harus memiliki kode negara Indonesia (tag 5802ID).',
      merchantName: '',
      merchantCity: '',
      countryCode: '',
      crcValid: false,
    };
  }
  if (payload.length < 12 || payload.slice(-8, -4) !== '6304') {
    return {
      valid: false,
      error: 'Format tag CRC (6304) pada akhir QRIS tidak ditemukan.',
      merchantName: '',
      merchantCity: '',
      countryCode: '',
      crcValid: false,
    };
  }

  const bodyWithTag63 = payload.slice(0, -4);
  const actualCrc = payload.slice(-4).toUpperCase();
  const expectedCrc = crc16Ccitt(bodyWithTag63);
  const crcValid = actualCrc === expectedCrc;

  const tags = parseEmvTags(payload);
  const findTag = (t: string) => tags.find((x) => x.tag === t)?.value || '';
  const merchantName = findTag('59');
  const merchantCity = findTag('60');
  const countryCode = findTag('58');

  if (!crcValid) {
    return {
      valid: false,
      error: `Checksum CRC tidak cocok (terbaca ${actualCrc}, seharusnya ${expectedCrc}).`,
      merchantName,
      merchantCity,
      countryCode,
      crcValid: false,
    };
  }

  return {
    valid: true,
    merchantName,
    merchantCity,
    countryCode,
    crcValid: true,
  };
}

/**
 * Mengubah QRIS statis menjadi QRIS dinamis dengan nominal tertentu:
 * 1. Hapus 8 karakter terakhir (tag 6304 + CRC lama).
 * 2. Ganti 010211 (statis) menjadi 010212 (dinamis).
 * 3. Sisipkan tag nominal 54 + panjang 2 digit + nominal tepat sebelum tag 5802ID.
 *    (Jika sebelumnya sudah ada tag 54, bersihkan dulu agar tidak ganda).
 * 4. Tambahkan 6304 + hitung CRC16-CCITT (polinom 0x1021, init 0xFFFF) huruf besar.
 */
export function buatQrisDinamis(payloadStatis: string, nominal: number): string {
  const cleanPayload = String(payloadStatis || '').trim();
  if (!cleanPayload || cleanPayload.length < 16) {
    throw new Error('Payload QRIS statis belum tersedia.');
  }
  const intNominal = Math.round(Number(nominal) || 0);
  if (intNominal <= 0) {
    throw new Error('Nominal QRIS harus lebih dari 0.');
  }

  // 1. Hapus 8 karakter terakhir (6304 + CRC lama)
  let tanpaCrc = cleanPayload.slice(0, -8);

  // 2. Ganti 010211 -> 010212
  tanpaCrc = tanpaCrc.replace('010211', '010212');

  // Pastikan tidak ada tag 54 ganda bila input sudah mengandung nominal
  const tags = parseEmvTags(tanpaCrc);
  if (tags.some((t) => t.tag === '54')) {
    tanpaCrc = tags
      .filter((t) => t.tag !== '54')
      .map((t) => `${t.tag}${String(t.length).padStart(2, '0')}${t.value}`)
      .join('');
  }

  const idx58 = tanpaCrc.indexOf('5802ID');
  if (idx58 === -1) {
    throw new Error('Tag 5802ID tidak ditemukan pada payload QRIS.');
  }

  // 3. Sisipkan tag 54 + panjang 2 digit + nominal sebelum tag 5802ID
  const nominalStr = String(intNominal);
  const tag54 = `54${String(nominalStr.length).padStart(2, '0')}${nominalStr}`;
  const denganNominal = tanpaCrc.slice(0, idx58) + tag54 + tanpaCrc.slice(idx58);

  // 4. Tambahkan 6304 dan hitung CRC16-CCITT
  const untukCrc = `${denganNominal}6304`;
  const crc = crc16Ccitt(untukCrc);
  return `${untukCrc}${crc}`;
}

export async function renderQrisDataUrl(
  qrisString: string,
  logoUrl?: string,
  size = 520
): Promise<string> {
  const canvas = document.createElement('canvas');
  await QRCode.toCanvas(canvas, qrisString, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });

  if (logoUrl) {
    try {
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            // Logo maksimal 20% area QR (diameter ~ 40% lebar masih 16% area, pakai 18% area -> sisi ~ 36%?)
            // Wait: 0.35 * 0.35 = 12.25% area (<= 20% area QR) dan aman untuk ECC level H!
            const logoSide = Math.round(size * 0.22);
            const pad = 8;
            const x = Math.round((size - logoSide) / 2);
            const y = Math.round((size - logoSide) / 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.roundRect(x - pad, y - pad, logoSide + pad * 2, logoSide + pad * 2, 12);
            ctx.fill();
            ctx.drawImage(img, x, y, logoSide, logoSide);
          }
          resolve();
        };
        img.onerror = () => resolve();
        img.src = logoUrl;
      });
    } catch {
      // Abaikan jika logo gagal dimuat CORS
    }
  }

  return canvas.toDataURL('image/png');
}
