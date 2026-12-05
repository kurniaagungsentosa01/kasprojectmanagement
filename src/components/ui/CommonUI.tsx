import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  X,
} from 'lucide-react';
import type { ToastMessage } from '../../context/AppStoreContext';

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const map: Record<string, { cls: string; icon: React.ReactNode }> = {
    'On Track': {
      cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
    },
    Completed: {
      cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
    },
    Hadir: {
      cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
    },
    Paid: {
      cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
    },
    Approved: {
      cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
    },
    Available: {
      cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
    },
    Baik: {
      cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
    },
    Active: {
      cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      icon: <CheckCircle2 className="w-3 h-3 shrink-0" />,
    },
    Warning: {
      cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      icon: <AlertTriangle className="w-3 h-3 shrink-0" />,
    },
    'Pending Approval': {
      cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      icon: <Clock className="w-3 h-3 shrink-0" />,
    },
    Pending: {
      cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      icon: <Clock className="w-3 h-3 shrink-0" />,
    },
    Izin: {
      cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      icon: <Clock className="w-3 h-3 shrink-0" />,
    },
    Maintenance: {
      cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      icon: <AlertTriangle className="w-3 h-3 shrink-0" />,
    },
    'Perlu Servis': {
      cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      icon: <AlertTriangle className="w-3 h-3 shrink-0" />,
    },
    Review: {
      cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      icon: <Clock className="w-3 h-3 shrink-0" />,
    },
    High: {
      cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      icon: <AlertTriangle className="w-3 h-3 shrink-0" />,
    },
    Critical: {
      cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      icon: <AlertCircle className="w-3 h-3 shrink-0" />,
    },
    Delayed: {
      cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      icon: <AlertCircle className="w-3 h-3 shrink-0" />,
    },
    Alpha: {
      cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      icon: <AlertCircle className="w-3 h-3 shrink-0" />,
    },
    Overdue: {
      cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      icon: <AlertCircle className="w-3 h-3 shrink-0" />,
    },
    Rejected: {
      cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      icon: <AlertCircle className="w-3 h-3 shrink-0" />,
    },
    Damaged: {
      cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      icon: <AlertCircle className="w-3 h-3 shrink-0" />,
    },
    Urgent: {
      cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      icon: <AlertCircle className="w-3 h-3 shrink-0" />,
    },
  };

  const entry = map[status] || {
    cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    icon: <Info className="w-3 h-3 shrink-0" />,
  };

  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded-[6px] border whitespace-nowrap ${entry.cls}`}>
      {entry.icon}
      <span>{status}</span>
    </span>
  );
};

export const ProgressBar: React.FC<{
  value: number;
  color?: 'orange' | 'green' | 'blue' | 'red';
  showLabel?: boolean;
}> = ({ value, color = 'blue', showLabel = false }) => {
  const safe = Math.min(100, Math.max(0, value));
  const barColor =
    color === 'green'
      ? 'bg-emerald-500'
      : color === 'orange'
      ? 'bg-[#EA7818]'
      : color === 'red'
      ? 'bg-rose-500'
      : 'bg-sky-500';

  return (
    <div className="flex items-center gap-2 w-full">
      <div className="flex-1 h-1.5 bg-[#0D2842] rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-300 ${barColor}`} style={{ width: `${safe}%` }} />
      </div>
      {showLabel && <span className="text-[11px] font-mono tabular-nums text-slate-300 w-9 text-right">{safe}%</span>}
    </div>
  );
};

export const KPICard: React.FC<{
  title: string;
  value: string;
  trend: string;
  trendType: 'up' | 'down' | 'warn';
  icon: React.ReactNode;
  accentBg: string;
}> = ({ title, value, trend, trendType, icon, accentBg }) => {
  const trendCls =
    trendType === 'up' ? 'text-emerald-400' : trendType === 'down' ? 'text-rose-400' : 'text-amber-400';
  const valueSizeCls =
    value.length > 15
      ? 'text-[14px] sm:text-[14.5px] xl:text-[15px]'
      : 'text-[17px] xl:text-[19px]';

  return (
    <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-3.5 flex flex-col justify-between transition-colors hover:border-sky-400/30 min-w-0">
      <div>
        <div className="flex items-center gap-2.5">
          <div className={`w-7 h-7 rounded-[7px] flex items-center justify-center shrink-0 ${accentBg}`}>
            {icon}
          </div>
          <div className="text-[11px] font-medium text-slate-400 truncate">{title}</div>
        </div>
        <div
          className={`mt-2 font-bold text-white font-display tabular-nums leading-tight whitespace-nowrap ${valueSizeCls}`}
          title={value}
        >
          {value}
        </div>
      </div>
      <div className="mt-2.5 pt-2 border-t border-sky-400/10 flex items-center text-[10.5px]">
        <span className={`font-medium tabular-nums truncate ${trendCls}`}>{trend}</span>
      </div>
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, subtitle, children, maxWidth = 'max-w-xl' }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`w-full ${maxWidth} bg-[#071A2D] border border-sky-400/25 rounded-[10px] shadow-2xl max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-sky-400/15">
          <div>
            <h3 className="text-[15px] font-semibold text-white">{title}</h3>
            {subtitle && <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1.5 rounded-[6px] text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  confirmVariant?: 'danger' | 'primary';
}> = ({ open, onCancel, onConfirm, title, message, confirmLabel = 'Hapus', confirmVariant = 'danger' }) => {
  if (!open) return null;
  const confirmBtnCls =
    confirmVariant === 'primary'
      ? 'bg-[#EA7818] hover:bg-[#d96c12] text-white'
      : 'bg-rose-600 hover:bg-rose-500 text-white';
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <p className="text-[13px] text-slate-300 leading-relaxed">{message}</p>
      <div className="mt-5 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-[12px] font-medium rounded-[6px] border border-sky-400/20 text-slate-300 hover:bg-white/5"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`px-4 py-2 text-[12px] font-semibold rounded-[6px] ${confirmBtnCls}`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}> = ({ title, description, actionLabel, onAction, icon }) => (
  <div className="bg-[#081C30] border border-sky-400/15 rounded-[8px] p-10 text-center flex flex-col items-center">
    {icon && <div className="w-11 h-11 rounded-[8px] bg-sky-500/10 text-sky-400 flex items-center justify-center mb-3">{icon}</div>}
    <h4 className="text-[14px] font-semibold text-white">{title}</h4>
    <p className="text-[12px] text-slate-400 mt-1 max-w-md">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 px-4 py-2 rounded-[6px] bg-[#EA7818] hover:bg-[#d96c12] text-white text-[12px] font-semibold"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-3 animate-pulse">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-11 rounded-[8px] bg-[#081C30] border border-sky-400/10" />
    ))}
  </div>
);

export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-16 md:bottom-5 right-5 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2.5rem)]">
      {toasts.map((t) => {
        const border =
          t.type === 'success'
            ? 'border-emerald-500/40'
            : t.type === 'error'
            ? 'border-rose-500/40'
            : t.type === 'warning'
            ? 'border-amber-500/40'
            : 'border-sky-500/40';
        return (
          <div key={t.id} className={`bg-[#092036] border ${border} rounded-[8px] p-3 shadow-xl flex items-start justify-between gap-3`}>
            <div>
              <div className="text-[12px] font-semibold text-white">{t.title}</div>
              {t.description && <div className="text-[11px] text-slate-300 mt-0.5">{t.description}</div>}
            </div>
            <button type="button" onClick={() => onDismiss(t.id)} aria-label="Tutup notifikasi" className="text-slate-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      let parsedMsg = this.state.error.message;
      try {
        const parsed = JSON.parse(this.state.error.message);
        if (parsed?.error) parsedMsg = `${parsed.error} (${parsed.operationType} ${parsed.path || ''})`;
      } catch {
        // non-json error
      }
      return (
        <div className="min-h-screen bg-[#041526] text-white flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#081C30] border border-rose-500/30 rounded-[10px] p-6">
            <h2 className="text-[18px] font-bold text-rose-400">Terjadi Gangguan Sistem</h2>
            <p className="text-[13px] text-slate-300 mt-2 break-words">{parsedMsg}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 rounded-[6px] bg-[#EA7818] text-white text-[12px] font-semibold"
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
