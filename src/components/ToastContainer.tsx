import React from 'react';
import { AlertCircle, CheckCircle2, Info, WifiOff, X } from 'lucide-react';
import type { ToastItem } from '../types';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      data-testid="toast-container"
      className="fixed bottom-24 right-4 sm:right-6 z-[90] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      aria-live="polite"
      aria-atomic="true"
    >
      {toasts.map((toast) => {
        const toneStyles =
          toast.tone === 'success'
            ? 'bg-[#111214] text-white border-[#2B2D33]'
            : toast.tone === 'error'
            ? 'bg-[#FFF1F1] text-[#8F1D1D] border-[#F8C4C4]'
            : toast.tone === 'warning'
            ? 'bg-[#FFF9E6] text-[#7A5200] border-[#F3DA8D]'
            : 'bg-white text-[#111214] border-[#E8EAF0]';

        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'error'
            ? AlertCircle
            : toast.tone === 'warning'
            ? WifiOff
            : Info;

        const iconColor =
          toast.tone === 'success'
            ? 'text-[#E8EE63]'
            : toast.tone === 'error'
            ? 'text-[#E54848]'
            : toast.tone === 'warning'
            ? 'text-[#C2820A]'
            : 'text-[#6B7280]';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-2xl border shadow-lg text-sm font-medium transition-all ${toneStyles}`}
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Cerrar notificación"
              className="opacity-60 hover:opacity-100 transition-opacity shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
