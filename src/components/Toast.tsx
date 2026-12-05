import { CheckCircle2, Info, Link2, AlertTriangle, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2 pointer-events-none">
      {toasts.map((toast) => {
        const Icon =
          toast.variant === 'warning'
            ? AlertTriangle
            : toast.variant === 'success'
            ? CheckCircle2
            : toast.title.toLowerCase().includes('linked')
            ? Link2
            : Info;

        return (
          <div
            key={toast.id}
            className="animate-toast-in pointer-events-auto flex items-center gap-3 rounded-xl border border-[#243330] bg-[#131B1A] px-4 py-3 text-white shadow-xl"
          >
            <Icon
              className={`h-4 w-4 shrink-0 ${
                toast.variant === 'warning'
                  ? 'text-[#FBBF24]'
                  : toast.variant === 'success'
                  ? 'text-[#4ADE80]'
                  : 'text-[#86C5B8]'
              }`}
            />
            <div className="min-w-0">
              <p className="text-xs font-bold">{toast.title}</p>
              {toast.subtitle && (
                <p className="text-[11px] text-[#C2CDC8]">{toast.subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss toast"
              className="ml-1 rounded-md p-0.5 text-[#899794] hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
