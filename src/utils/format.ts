export function formatRupiah(amount: number | string | undefined | null): string {
  const num = Math.round(Number(amount) || 0);
  const abs = Math.abs(num).toLocaleString('id-ID');
  return num < 0 ? `-Rp${abs}` : `Rp${abs}`;
}

export function formatTanggal(iso: string | undefined | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTanggalPendek(iso: string | undefined | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function normalizeIndoPhone(phone: string): string {
  let p = String(phone || '').replace(/[^0-9]/g, '');
  if (p.startsWith('62')) p = '0' + p.slice(2);
  return p;
}

export function isValidIndoPhone(phone: string): boolean {
  const p = normalizeIndoPhone(phone);
  return /^08[0-9]{8,12}$/.test(p);
}

export function getWhatsAppUrl(phone: string, text: string): string {
  let p = String(phone || '').replace(/[^0-9]/g, '');
  if (p.startsWith('0')) p = '62' + p.slice(1);
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}

export function fileToCompressedBase64(file: File, maxDim = 900, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal memuat berkas.'));
    reader.readAsDataURL(file);
  });
}

export function downloadExcelCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escapeCell = (v: string | number) => {
    const s = String(v ?? '');
    if (/[",\n\r;]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  // UTF-8 BOM + semicolon/comma CSV yang langsung terbuka rapi di Microsoft Excel Indonesia
  const lines = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))];
  const csv = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
