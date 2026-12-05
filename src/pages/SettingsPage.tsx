import React from 'react';
import { Building2, Check, Database, FolderKanban, Lock, Shield } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { ROLE_PERMISSIONS } from '../utils/calculations';
import { GoogleSignInButton } from '../components/ui/GoogleSignInButton';
import type { UserRole } from '../types/erp';

const ALL_ROLES = Object.keys(ROLE_PERMISSIONS) as UserRole[];

export const SettingsPage: React.FC = () => {
  const {
    userProfile,
    setActiveRole,
    canSwitchRoles,
    firebaseUser,
    driveAccessToken,
    isDemoMode,
    signInWithGoogle,
    connectGoogleDrive,
    canAccess,
    navigate,
    logout,
  } = useAppStore();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[20px] font-bold text-white">Pengaturan Sistem & Otorisasi (RBAC)</h1>
        <p className="text-[12.5px] text-slate-400">
          Profil pengguna aktif, konfigurasi role berbasis akses (RBAC), dan status sinkronisasi database Firebase.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* User Profile & Firebase Card */}
        <div className="lg:col-span-5 bg-[#081C30] border border-sky-400/15 rounded-[8px] p-5 space-y-4">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-full bg-[#0E2B47] border border-sky-400/30 overflow-hidden shrink-0">
              {userProfile.avatarUrl && (
                <img src={userProfile.avatarUrl} alt={userProfile.displayName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              )}
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-white">{userProfile.displayName}</h3>
              <div className="text-[12px] text-slate-400">{userProfile.email}</div>
              <div className="text-[11.5px] text-amber-400 font-semibold mt-0.5">Role Aktif: {userProfile.role}</div>
            </div>
          </div>

          <div className="p-3.5 rounded-[7px] bg-[#061627] border border-sky-400/12 space-y-2 text-[12px]">
            <div className="flex items-center gap-2 font-semibold text-white">
              <Database className="w-4 h-4 text-sky-400" />
              Status Koneksi Firebase Firestore
            </div>
            <p className="text-slate-300">
              {firebaseUser
                ? `Terhubung secara real-time sebagai ${firebaseUser.email}. Semua perubahan tersimpan langsung ke Firestore.`
                : isDemoMode
                ? 'Saat ini berjalan dalam Mode Demo Eksekutif. Hubungkan akun Google untuk sinkronisasi cloud persisten.'
                : 'Belum terhubung.'}
            </p>
            <div className="pt-1 flex gap-2">
              {!firebaseUser ? (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-3.5 py-1.5 rounded-[6px] bg-[#EA7818] text-white text-[12px] font-semibold"
                >
                  Hubungkan Google Auth
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="px-3.5 py-1.5 rounded-[6px] border border-rose-500/40 text-rose-400 text-[12px] font-medium"
                >
                  Keluar Akun
                </button>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-[7px] bg-[#061627] border border-sky-400/12 space-y-2 text-[12px]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-white">
                <FolderKanban className="w-4 h-4 text-amber-400" />
                Integrasi Google Drive
              </div>
              <span
                className={`px-2 py-0.5 rounded-[5px] text-[10.5px] font-medium border ${
                  driveAccessToken
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-slate-700/40 text-slate-300 border-slate-600/40'
                }`}
              >
                {driveAccessToken ? 'Terhubung' : 'Belum Terhubung'}
              </span>
            </div>
            <p className="text-slate-300">
              {driveAccessToken
                ? 'Akses Google Drive aktif untuk mengelola, mengunggah, dan menautkan file proyek.'
                : 'Hubungkan akun Google Anda untuk mengakses, mengunggah, dan menyinkronkan dokumen proyek dengan izin Anda.'}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-2">
              {!driveAccessToken ? (
                <GoogleSignInButton onClick={() => void connectGoogleDrive()} label="Sign in with Google" />
              ) : canAccess('documents') ? (
                <button
                  type="button"
                  onClick={() => navigate('documents')}
                  className="px-3.5 py-1.5 rounded-[6px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold"
                >
                  Buka Google Drive di Dokumen
                </button>
              ) : null}
            </div>
          </div>

          <div className="p-3.5 rounded-[7px] bg-[#061627] border border-sky-400/12 space-y-1.5 text-[12px]">
            <div className="flex items-center gap-2 font-semibold text-white">
              <Building2 className="w-4 h-4 text-amber-400" />
              Identitas Perusahaan
            </div>
            <div className="text-slate-300 font-medium">CV KURNIA AGUNG SENTOSA</div>
            <div className="text-slate-400 text-[11.5px] italic">&ldquo;Kelola Proyek, Optimalkan Sumber Daya, Raih Hasil Terbaik&rdquo;</div>
          </div>
        </div>

        {/* Role Switcher & Permission Matrix */}
        <div className="lg:col-span-7 bg-[#081C30] border border-sky-400/15 rounded-[8px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[14px] font-semibold text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              {canSwitchRoles
                ? 'Simulasi & Matriks Role-Based Access Control (11 Role)'
                : 'Matriks Hak Akses Role-Based Access Control (11 Role)'}
            </h3>
            {!canSwitchRoles && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[5px] bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-medium">
                <Lock className="w-3 h-3" /> Dikunci oleh Admin
              </span>
            )}
          </div>

          {!canSwitchRoles && (
            <p className="text-[12px] text-slate-400">
              Role akun Anda ditetapkan dari server dan hanya dapat diubah oleh Admin.
            </p>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {ALL_ROLES.map((role) => {
              const active = userProfile.role === role;
              return (
                <button
                  key={role}
                  type="button"
                  disabled={!canSwitchRoles}
                  onClick={() => void setActiveRole(role)}
                  className={`px-3 py-2 rounded-[6px] border text-left text-[12px] flex items-center justify-between transition-colors ${
                    active
                      ? 'bg-[#EA7818] text-white border-[#EA7818] font-semibold'
                      : 'bg-[#061627] text-slate-300 border-sky-400/15 hover:border-sky-400/40 disabled:opacity-50 disabled:cursor-not-allowed'
                  }`}
                >
                  <span className="truncate">{role}</span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="p-3.5 rounded-[7px] bg-[#061627] border border-sky-400/12 text-[12px]">
            <div className="text-slate-400 text-[11px] mb-1.5">Modul yang dapat diakses oleh role <strong className="text-white">{userProfile.role}</strong>:</div>
            <div className="flex flex-wrap gap-1.5">
              {ROLE_PERMISSIONS[userProfile.role].map((mod) => (
                <span key={mod} className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/25 text-sky-300 text-[11px] font-mono">
                  {mod === '*' ? 'ALL MODULES (FULL ACCESS)' : mod}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
