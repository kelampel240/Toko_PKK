import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  Trash2,
  UserCheck,
  Zap,
} from 'lucide-react';
import { callApi, isRemoteMode } from '../../api/client';
import { SessionUser } from '../../types';
import {
  QuickAccessEntry,
  getQuickAccessList,
  removeQuickAccess,
  saveQuickAccess,
  verifyQuickAccessPin,
} from '../../utils/quickAccess';

interface LoginModalProps {
  onSuccess: (session: SessionUser) => void;
  onCancel: () => void;
}

export const LoginScreen: React.FC<LoginModalProps> = ({ onSuccess, onCancel }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberQuick, setRememberQuick] = useState(true);
  const [quickPinSetup, setQuickPinSetup] = useState('');

  const [quickList, setQuickList] = useState<QuickAccessEntry[]>(() => getQuickAccessList());
  const [selectedQuick, setSelectedQuick] = useState<QuickAccessEntry | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // State untuk wajib ganti password pada login pertama
  const [pendingSession, setPendingSession] = useState<SessionUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    setQuickList(getQuickAccessList());
  }, []);

  const finishLogin = async (ses: SessionUser) => {
    if (rememberQuick) {
      await saveQuickAccess(ses, quickPinSetup);
      setQuickList(getQuickAccessList());
    }
    onSuccess(ses);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (rememberQuick && quickPinSetup.trim() !== '' && !/^\d{4,6}$/.test(quickPinSetup.trim())) {
      setError('PIN Akses Cepat harus 4–6 angka, atau kosongkan untuk 1-ketuk.');
      return;
    }
    setLoading(true);
    try {
      const ses = await callApi<SessionUser>('login', { username, password });
      if (ses.wajib_ganti_password) {
        setPendingSession(ses);
      } else {
        await finishLogin(ses);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoLogin = async (peran: 'superadmin' | 'operator' = 'superadmin') => {
    setError('');
    setLoading(true);
    try {
      const ses = await callApi<SessionUser>('demo_login', { peran });
      onSuccess(ses);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk cepat demo.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickEntryClick = async (entry: QuickAccessEntry) => {
    setError('');
    if (entry.requirePin) {
      setSelectedQuick(entry);
      setPinInput('');
      return;
    }
    await unlockQuickEntry(entry);
  };

  const unlockQuickEntry = async (entry: QuickAccessEntry, enteredPin?: string) => {
    setError('');
    if (entry.requirePin) {
      const ok = await verifyQuickAccessPin(entry.session.id_pengguna, enteredPin || '');
      if (!ok) {
        setError('PIN Akses Cepat tidak cocok.');
        return;
      }
    }
    setLoading(true);
    try {
      const verified = await callApi<SessionUser>('cek_sesi', {}, entry.session.token);
      onSuccess(verified);
    } catch {
      removeQuickAccess(entry.session.id_pengguna);
      setQuickList(getQuickAccessList());
      setSelectedQuick(null);
      setUsername(entry.session.username);
      setError('Sesi akses cepat sudah habis masa berlakunya. Silakan masukkan kata sandi sekali lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveQuick = (idPengguna: string) => {
    removeQuickAccess(idPengguna);
    setQuickList(getQuickAccessList());
    if (selectedQuick?.session.id_pengguna === idPengguna) {
      setSelectedQuick(null);
      setPinInput('');
    }
  };

  const handleFirstPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingSession) return;
    setError('');
    if (newPassword.length < 6) {
      setError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    if (newPassword === 'ampel2026') {
      setError('Kata sandi baru harus berbeda dari kata sandi bawaan.');
      return;
    }
    setLoading(true);
    try {
      await callApi('ganti_password_pertama', { password_baru: newPassword }, pendingSession.token);
      await finishLogin({ ...pendingSession, wajib_ganti_password: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengganti kata sandi.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyQuickUrl = () => {
    const base = `${window.location.origin}${window.location.pathname}`;
    const quickUrl = `${base}#petugas`;
    navigator.clipboard?.writeText(quickUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    });
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="text-sm font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Toko</span>
          </button>
          <button
            type="button"
            onClick={handleCopyQuickUrl}
            className="text-xs font-semibold text-teal-800 hover:text-teal-950 inline-flex items-center gap-1.5"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Link Tersalin' : 'Salin Link Masuk'}</span>
          </button>
        </div>

        {!pendingSession ? (
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-800 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">Masuk Pengelola Toko</h1>
                <p className="text-sm text-slate-600">Operator &amp; Super Admin TP PKK Ampel</p>
              </div>
            </div>

            {/* Bagian Akses Masuk Cepat & Demo 1-Klik */}
            <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-teal-900 font-bold text-sm">
                  <Zap className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>Akses Masuk Cepat</span>
                </div>
                <span className="text-xs font-medium text-teal-800">1-Klik</span>
              </div>

                {quickList.length > 0 && (
                  <div className="space-y-2">
                    {quickList.map((entry) => {
                      const isSelected = selectedQuick?.session.id_pengguna === entry.session.id_pengguna;
                      return (
                        <div
                          key={entry.session.id_pengguna}
                          className="bg-white border border-teal-200 rounded-xl p-3 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => handleQuickEntryClick(entry)}
                              className="flex-1 text-left flex items-center gap-2.5 min-w-0"
                            >
                              <UserCheck className="w-5 h-5 text-teal-700 shrink-0" />
                              <div className="min-w-0">
                                <p className="font-bold text-sm text-slate-900 truncate">
                                  {entry.session.nama}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {entry.session.username} ·{' '}
                                  <span className="uppercase">{entry.session.peran}</span> ·{' '}
                                  {entry.requirePin ? 'Pakai PIN' : '1-Ketuk'}
                                </p>
                              </div>
                            </button>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={loading}
                                onClick={() => handleQuickEntryClick(entry)}
                                className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold whitespace-nowrap"
                              >
                                {entry.requirePin ? 'Buka PIN' : 'Masuk'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveQuick(entry.session.id_pengguna)}
                                title="Hapus akses cepat dari perangkat ini"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {isSelected && entry.requirePin && (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                unlockQuickEntry(entry, pinInput);
                              }}
                              className="flex items-center gap-2 pt-1 border-t border-slate-100"
                            >
                              <input
                                type="password"
                                inputMode="numeric"
                                pattern="\d{4,6}"
                                maxLength={6}
                                autoFocus
                                required
                                value={pinInput}
                                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                                placeholder="PIN 4–6 angka"
                                className="flex-1 min-h-[42px] px-3 py-2 text-base font-mono-num rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
                              />
                              <button
                                type="submit"
                                disabled={loading}
                                className="min-h-[42px] px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold whitespace-nowrap"
                              >
                                Buka
                              </button>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickDemoLogin('superadmin')}
                    className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Zap className="w-4 h-4 shrink-0" />
                    <span>Demo Super Admin</span>
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickDemoLogin('operator')}
                    className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white border border-teal-300 hover:bg-teal-100/60 text-teal-900 text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <UserCheck className="w-4 h-4 shrink-0" />
                    <span>Demo Kasir Toko</span>
                  </button>
                </div>
                <p className="text-xs text-teal-800/90 leading-relaxed">
                  {isRemoteMode
                    ? 'Mode demo berjalan aman di browser tanpa mengubah data Google Spreadsheet asli.'
                    : 'Mode lokal aktif langsung di browser.'}
                </p>
              </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Atau masuk akun pengelola (Spreadsheet)
              </p>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">Username</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="superadmin atau username petugas"
                  className="w-full min-h-[46px] px-3.5 py-2.5 text-base rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">Kata Sandi</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full min-h-[46px] pl-3.5 pr-11 py-2.5 text-base rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Pengaturan Simpan Akses Cepat */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <label className="flex items-start gap-2.5 cursor-pointer text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={rememberQuick}
                    onChange={(e) => setRememberQuick(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-teal-700"
                  />
                  <span>
                    <strong className="text-slate-900">Aktifkan Akses Masuk Cepat</strong> di HP/komputer ini agar lain kali cukup 1 ketuk atau pakai PIN
                  </span>
                </label>

                {rememberQuick && (
                  <div className="pl-6">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={quickPinSetup}
                      onChange={(e) => setQuickPinSetup(e.target.value.replace(/\D/g, ''))}
                      placeholder="PIN Cepat 4–6 angka (opsional, kosongkan = 1-ketuk)"
                      className="w-full min-h-[40px] px-3 py-2 text-sm font-mono-num rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                )}
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-semibold text-base transition-colors"
              >
                {loading ? 'Memeriksa...' : 'Masuk ke Panel'}
              </button>
            </form>
          </div>
        ) : (
          <form onSubmit={handleFirstPasswordChange} className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">Wajib Ganti Kata Sandi</h1>
                <p className="text-sm text-slate-600">
                  Demi keamanan, ganti kata sandi bawaan pada login pertama.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">Kata Sandi Baru</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full min-h-[46px] px-3.5 py-2.5 text-base rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">Ulangi Kata Sandi Baru</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ketik ulang kata sandi baru"
                  className="w-full min-h-[46px] px-3.5 py-2.5 text-base rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-base inline-flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-5 h-5" />
              <span>{loading ? 'Menyimpan...' : 'Simpan & Lanjutkan'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
