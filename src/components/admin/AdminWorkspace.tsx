import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Lock, LogOut, RefreshCw, Store } from 'lucide-react';
import { callApi, isDemoToken } from '../../api/client';
import { AdminDataResponse, MenuItem, SessionUser } from '../../types';
import { DynamicIcon } from '../DynamicIcon';
import {
  OperatorDashboard,
  OperatorInventaris,
  OperatorKas,
  OperatorLaporan,
  OperatorMitra,
  OperatorOrders,
  OperatorPos,
  OperatorProduk,
  OperatorSetoran,
  OperatorStok,
} from './OperatorSections';
import {
  SuperAdminLog,
  SuperAdminMenu,
  SuperAdminPengaturan,
  SuperAdminPengguna,
  SuperAdminQris,
  SuperAdminVoucher,
} from './SuperAdminSections';

interface AdminWorkspaceProps {
  session: SessionUser;
  initialMenu?: string;
  onLogout: () => void;
  onLockScreen?: () => void;
  onBackToStore: () => void;
}

function playNotificationBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch {
    // ignore autoplay restriction
  }
}

export const AdminWorkspace: React.FC<AdminWorkspaceProps> = ({
  session,
  initialMenu = 'op_dashboard',
  onLogout,
  onLockScreen,
  onBackToStore,
}) => {
  const [data, setData] = useState<AdminDataResponse | null>(null);
  const [activeMenu, setActiveMenu] = useState(initialMenu);

  useEffect(() => {
    if (initialMenu) setActiveMenu(initialMenu);
  }, [initialMenu]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const prevPendingCount = useRef<number | null>(null);

  const loadData = useCallback(async () => {
    setError('');
    try {
      const res = await callApi<AdminDataResponse>('get_admin_data', {}, session.token);
      setData(res);
      const pending = res.pesanan.filter(
        (p) => p.status === 'Menunggu Pembayaran' || p.status === 'Menunggu Verifikasi'
      ).length;
      if (prevPendingCount.current !== null && pending > prevPendingCount.current) {
        playNotificationBeep();
      }
      prevPendingCount.current = pending;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data pengelola.');
    } finally {
      setLoading(false);
    }
  }, [session.token]);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 25000);
    return () => clearInterval(timer);
  }, [loadData]);

  const visibleMenus = useMemo<MenuItem[]>(() => {
    if (!data) return [];
    const allowedRoles = session.peran === 'superadmin' ? ['operator', 'superadmin'] : ['operator'];
    return data.menu
      .filter((m) => allowedRoles.includes(m.peran) && m.tampil === 'TRUE')
      .sort((a, b) => Number(a.urutan) - Number(b.urutan));
  }, [data, session.peran]);

  const pendingBadgeCount = useMemo(() => {
    if (!data) return 0;
    return data.pesanan.filter(
      (p) => p.status === 'Menunggu Pembayaran' || p.status === 'Menunggu Verifikasi'
    ).length;
  }, [data]);

  const renderSection = () => {
    if (!data) return null;
    switch (activeMenu) {
      case 'op_dashboard':
        return <OperatorDashboard data={data} session={session} onRefresh={loadData} onNavigate={setActiveMenu} />;
      case 'op_pesanan':
        return <OperatorOrders data={data} session={session} onRefresh={loadData} onNavigate={setActiveMenu} />;
      case 'op_kasir':
        return <OperatorPos data={data} session={session} onRefresh={loadData} onNavigate={setActiveMenu} />;
      case 'op_stok':
        return <OperatorStok data={data} session={session} onRefresh={loadData} onNavigate={setActiveMenu} />;
      case 'op_produk':
        return <OperatorProduk data={data} session={session} onRefresh={loadData} onNavigate={setActiveMenu} />;
      case 'op_mitra':
        return <OperatorMitra data={data} session={session} onRefresh={loadData} onNavigate={setActiveMenu} />;
      case 'op_setoran':
        return <OperatorSetoran data={data} session={session} onRefresh={loadData} onNavigate={setActiveMenu} />;
      case 'op_kas':
        return <OperatorKas data={data} session={session} onRefresh={loadData} onNavigate={setActiveMenu} />;
      case 'op_inventaris':
        return <OperatorInventaris data={data} session={session} onRefresh={loadData} onNavigate={setActiveMenu} />;
      case 'op_laporan':
        return <OperatorLaporan data={data} session={session} onRefresh={loadData} onNavigate={setActiveMenu} />;
      case 'sa_pengaturan':
        return session.peran === 'superadmin' ? (
          <SuperAdminPengaturan data={data} session={session} onRefresh={loadData} />
        ) : null;
      case 'sa_qris':
        return session.peran === 'superadmin' ? (
          <SuperAdminQris data={data} session={session} onRefresh={loadData} />
        ) : null;
      case 'sa_voucher':
        return session.peran === 'superadmin' ? (
          <SuperAdminVoucher data={data} session={session} onRefresh={loadData} />
        ) : null;
      case 'sa_menu':
        return session.peran === 'superadmin' ? (
          <SuperAdminMenu data={data} session={session} onRefresh={loadData} />
        ) : null;
      case 'sa_pengguna':
        return session.peran === 'superadmin' ? (
          <SuperAdminPengguna data={data} session={session} onRefresh={loadData} />
        ) : null;
      case 'sa_log':
        return session.peran === 'superadmin' ? (
          <SuperAdminLog data={data} session={session} onRefresh={loadData} />
        ) : null;
      default:
        return <OperatorDashboard data={data} session={session} onRefresh={loadData} onNavigate={setActiveMenu} />;
    }
  };

  const activeLabel = visibleMenus.find((m) => m.id_menu === activeMenu)?.label || 'Panel Pengelola';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Sidebar Navigasi */}
      <aside className="lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 flex flex-col justify-between no-print shrink-0">
        <div className="space-y-5">
          <div className="flex items-center justify-between lg:block px-1">
            <div>
              <p className="font-bold text-lg text-slate-900 leading-tight">
                {data?.pengaturan.nama_toko || 'Toko PKK Ampel'}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {session.nama} · <span className="uppercase">{session.peran}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onBackToStore}
              className="lg:hidden px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
            >
              Ke Toko
            </button>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {visibleMenus.map((m) => {
              const active = activeMenu === m.id_menu;
              return (
                <button
                  key={m.id_menu}
                  type="button"
                  onClick={() => setActiveMenu(m.id_menu)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-sm font-semibold inline-flex items-center justify-between gap-2 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <DynamicIcon name={m.ikon} className="w-4 h-4 shrink-0" />
                    <span>{m.label}</span>
                  </span>
                  {m.id_menu === 'op_pesanan' && pendingBadgeCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-xs font-mono-num font-bold ${
                        active ? 'bg-white text-teal-800' : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {pendingBadgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:flex flex-col gap-2 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onBackToStore}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-2"
          >
            <Store className="w-4 h-4" />
            <span>Lihat Halaman Toko</span>
          </button>
          {onLockScreen && (
            <button
              type="button"
              onClick={onLockScreen}
              className="min-h-[40px] px-3 rounded-xl border border-teal-200 text-sm font-semibold text-teal-800 hover:bg-teal-50 inline-flex items-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>Kunci Cepat</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[40px] px-3 rounded-xl border border-red-200 text-sm font-semibold text-red-700 hover:bg-red-50 inline-flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <div className="bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between gap-4 no-print">
          <h1 className="text-xl font-bold text-slate-900">{activeLabel}</h1>
          <div className="flex items-center gap-3">
            {pendingBadgeCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveMenu('op_pesanan')}
                className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Bell className="w-4 h-4 text-amber-700" />
                <span>{pendingBadgeCount} Pesanan Baru</span>
              </button>
            )}
            <button
              type="button"
              onClick={loadData}
              className="min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Muat Ulang</span>
            </button>
            {onLockScreen && (
              <button
                type="button"
                onClick={onLockScreen}
                className="lg:hidden min-h-[38px] px-3 rounded-xl border border-teal-200 text-xs font-semibold text-teal-800 inline-flex items-center gap-1"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Kunci</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="lg:hidden min-h-[38px] px-3 rounded-xl border border-red-200 text-xs font-semibold text-red-700"
            >
              Keluar
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-4">
          {isDemoToken(session.token) && (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 flex flex-wrap items-center justify-between gap-3 no-print">
              <p className="text-sm font-medium">
                <strong>Mode Simulasi Demo Aktif:</strong> Anda dapat mencoba seluruh menu ({session.peran === 'superadmin' ? 'Super Admin & Kasir' : 'Kasir & Operator'}) dengan bebas. Data hanya tersimpan di browser dan tidak mengubah Spreadsheet asli.
              </p>
              <button
                type="button"
                onClick={onLogout}
                className="px-3.5 py-2 rounded-xl bg-amber-900 text-white text-xs font-bold hover:bg-amber-950 whitespace-nowrap"
              >
                Keluar dari Demo
              </button>
            </div>
          )}
          {loading && !data ? (
            <div className="space-y-4">
              <div className="h-28 bg-white border border-slate-200 rounded-2xl animate-pulse" />
              <div className="h-64 bg-white border border-slate-200 rounded-2xl animate-pulse" />
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800">{error}</div>
          ) : (
            renderSection()
          )}
        </div>
      </main>
    </div>
  );
};
