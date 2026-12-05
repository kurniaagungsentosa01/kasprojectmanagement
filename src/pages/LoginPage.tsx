import React, { useState } from 'react';
import { ArrowRight, Building2, HardHat, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { GoogleSignInButton } from '../components/ui/GoogleSignInButton';

export const LoginPage: React.FC = () => {
  const { signInWithGoogle, enterDemoMode } = useAppStore();
  const [signingIn, setSigningIn] = useState(false);

  const handleGoogle = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#041526] text-[#E2ECF5] flex items-center justify-center p-4 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, rgba(234,120,24,0.18), transparent 45%), radial-gradient(circle at 80% 80%, rgba(56,189,248,0.16), transparent 50%)',
        }}
      />

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 bg-[#06182B] border border-sky-400/20 rounded-[10px] overflow-hidden shadow-2xl">
        {/* Left Brand Panel */}
        <div className="md:col-span-6 p-7 sm:p-9 bg-[#051220] border-b md:border-b-0 md:border-r border-sky-400/15 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[8px] bg-gradient-to-br from-[#EA7818] to-[#b85609] flex items-center justify-center shadow">
                <HardHat className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-[15px] font-extrabold tracking-wide text-white leading-tight">
                  CV KURNIA AGUNG SENTOSA
                </div>
                <div className="text-[11px] font-medium text-sky-400">
                  Construction Project Management
                </div>
              </div>
            </div>

            <h1 className="mt-7 text-[22px] sm:text-[25px] font-bold text-white leading-snug">
              Kelola Proyek, Optimalkan Sumber Daya, Raih Hasil Terbaik
            </h1>
            <p className="mt-3 text-[13px] text-slate-400 leading-relaxed">
              Platform kendali proyek konstruksi terintegrasi: RAB/BOQ, Backup Volume, Schedule Gantt, S-Curve,
              Manpower, Absensi, Payroll, Material, Alat Berat, Procurement, hingga Laporan Keuangan.
            </p>
          </div>

          <div className="mt-8 pt-5 border-t border-sky-400/12 grid grid-cols-2 gap-3 text-[11.5px]">
            <div className="flex items-center gap-2 text-slate-300">
              <Building2 className="w-4 h-4 text-[#EA7818] shrink-0" />
              <span>Multi-Proyek Realtime</span>
            </div>
            <div className="flex items-center gap-2 text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>RBAC 11 Role Akses</span>
            </div>
          </div>
        </div>

        {/* Right Sign-In Card */}
        <div className="md:col-span-6 p-7 sm:p-9 flex flex-col justify-center">
          <h2 className="text-[18px] font-bold text-white">Masuk ke Sistem</h2>
          <p className="text-[12.5px] text-slate-400 mt-1">
            Gunakan akun Google perusahaan untuk sinkronisasi database Firebase Firestore secara real-time.
          </p>

          <div className="mt-6 space-y-3">
            <GoogleSignInButton
              onClick={() => void handleGoogle()}
              disabled={signingIn}
              label={signingIn ? 'Menghubungkan...' : 'Sign in with Google'}
              className="w-full"
            />

            <div className="relative py-2 flex items-center">
              <div className="flex-1 border-t border-sky-400/15" />
              <span className="px-3 text-[11px] text-slate-400">atau</span>
              <div className="flex-1 border-t border-sky-400/15" />
            </div>

            <button
              type="button"
              onClick={enterDemoMode}
              className="w-full py-2.5 px-4 rounded-[8px] bg-[#081C30] hover:bg-[#0B253E] border border-sky-400/25 text-slate-200 font-medium text-[13px] flex items-center justify-center gap-2 transition-colors"
            >
              <span>Masuk Mode Demo Eksekutif</span>
              <ArrowRight className="w-4 h-4 text-sky-400" />
            </button>
          </div>

          <p className="mt-6 text-[11px] text-slate-500 leading-relaxed">
            Mode demo lokal menyediakan ruang kerja bersih tanpa data contoh sehingga Anda dapat membuat dan
            mengelola proyek, RAB/BOQ, schedule, absensi, payroll, dan keuangan langsung di browser.
          </p>
        </div>
      </div>
    </div>
  );
};
