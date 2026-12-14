import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { callApi, isRemoteMode } from '../../api/client';
import { SessionUser } from '../../types';

interface LoginModalProps {
  onSuccess: (session: SessionUser) => void;
  onCancel: () => void;
}

export const LoginScreen: React.FC<LoginModalProps> = ({ onSuccess, onCancel }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // State untuk wajib ganti password pada login pertama
  const [pendingSession, setPendingSession] = useState<SessionUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const ses = await callApi<SessionUser>('login', { username, password });
      if (ses.wajib_ganti_password) {
        setPendingSession(ses);
      } else {
        onSuccess(ses);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk.');
    } finally {
      setLoading(false);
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
      onSuccess({ ...pendingSession, wajib_ganti_password: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengganti kata sandi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <button
          type="button"
          onClick={onCancel}
          className="text-sm font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Toko</span>
        </button>

        {!pendingSession ? (
          <form onSubmit={handleLogin} className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-800 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">Masuk Pengelola Toko</h1>
                <p className="text-sm text-slate-600">Operator &amp; Super Admin TP PKK Ampel</p>
              </div>
            </div>

            {!isRemoteMode && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                Mode Lokal Aktif (<code className="font-mono">API_URL</code> belum diisi di <code className="font-mono">src/config.ts</code>). Akun awal: <span className="font-semibold">superadmin</span> / <span className="font-semibold">ampel2026</span>.
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">Username</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="superadmin"
                  className="w-full min-h-[46px] px-3.5 py-2.5 text-base rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">Kata Sandi</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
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
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-semibold text-base transition-colors"
            >
              {loading ? 'Memeriksa...' : 'Masuk ke Panel'}
            </button>
          </form>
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
