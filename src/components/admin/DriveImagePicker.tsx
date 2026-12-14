import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, FolderOpen, RefreshCw, Search, X } from 'lucide-react';
import { callApi } from '../../api/client';
import { DRIVE_FOLDER_ID } from '../../config';

export interface DriveImageItem {
  id: string;
  name: string;
  url: string;
  updatedAt?: string;
}

interface DriveImagePickerProps {
  token: string;
  title?: string;
  onSelect: (url: string) => void;
  onClose: () => void;
}

export const DRIVE_FOLDER_URL = `https://drive.google.com/drive/folders/${DRIVE_FOLDER_ID}`;

export const DriveImagePicker: React.FC<DriveImagePickerProps> = ({
  token,
  title = 'Pilih Foto dari Google Drive Toko',
  onSelect,
  onClose,
}) => {
  const [items, setItems] = useState<DriveImageItem[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFiles = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await callApi<DriveImageItem[]>('daftar_gambar_drive', {}, token);
      setItems(Array.isArray(res) ? res : []);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Gagal memuat daftar gambar dari Google Drive. Pastikan Code.gs terbaru sudah di-deploy.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFiles();
  }, [token]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) => it.name.toLowerCase().includes(q));
  }, [items, query]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FolderOpen className="w-5 h-5 text-teal-700 shrink-0" />
            <h3 className="font-bold text-base sm:text-lg text-slate-900 truncate">{title}</h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={DRIVE_FOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Buka Drive</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center gap-2.5 bg-slate-50">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama file foto..."
              className="w-full min-h-[38px] pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-sm"
            />
          </div>
          <button
            type="button"
            onClick={loadFiles}
            disabled={loading}
            className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="aspect-square rounded-xl bg-slate-200 animate-pulse" />
              ))}
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950 space-y-2">
              <p className="font-semibold">Belum bisa membaca daftar folder Drive otomatis:</p>
              <p>{error}</p>
              <p className="text-xs text-amber-900">
                Pastikan `Code.gs` terbaru sudah di-deploy sebagai <strong>New version</strong> di Apps Script, atau buka Google Drive lalu salin link file fotonya.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-10 space-y-2">
              <p className="font-semibold text-slate-800">Belum ada gambar di folder Google Drive toko</p>
              <p className="text-sm text-slate-600">
                Unggah gambar langsung dari form atau masukkan foto ke folder Google Drive Toko PKK, lalu klik Muat Ulang.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item.url);
                    onClose();
                  }}
                  className="group text-left bg-white border border-slate-200 hover:border-teal-600 rounded-xl overflow-hidden flex flex-col transition-all hover:shadow-sm"
                >
                  <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                    <img
                      src={item.url.includes('lh3.googleusercontent.com/d/') ? item.url.replace(/=w\d+$/, '=w320') : item.url}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-150"
                    />
                  </div>
                  <div className="p-2">
                    <p className="text-xs font-medium text-slate-800 truncate">{item.name}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
