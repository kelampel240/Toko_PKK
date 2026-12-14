/**
 * Konfigurasi URL Web App Google Apps Script untuk Toko PKK Kelurahan Ampel.
 *
 * Setelah deploy Code.gs sebagai Web App (Execute as: Me, Who has access: Anyone),
 * tempelkan URL Web App (/exec) di bawah ini atau atur melalui variabel lingkungan VITE_API_URL.
 *
 * Jika kosong (""), aplikasi berjalan dalam Mode Lokal (penyimpanan browser) untuk pratinjau/pengujian.
 */
export const API_URL: string =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_URL ||
  'https://script.google.com/macros/s/AKfycbwTUINphbzpkykUDcXCuzyYPgHmXN0gTWgP9896nOqGeyr1epXN7BRMUD6ffWNCCsW6/exec';

export const SPREADSHEET_ID = '1ZRMhMRpBrm2ILWGqTO_BAElrmnM9tgDLjFa0HbgB_Sw';
export const DRIVE_FOLDER_ID = '1rh2hWXwfnYJtKEI79eoGy68H1Y1FoEG_';
