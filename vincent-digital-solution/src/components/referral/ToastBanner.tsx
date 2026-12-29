import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  tone: ToastTone;
  text: string;
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export default function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const toneStyles: Record<ToastTone, string> = {
    success: 'bg-emerald-950 text-emerald-50 border-emerald-800',
    error: 'bg-red-950 text-red-50 border-red-800',
    info: 'bg-blue-950 text-blue-50 border-blue-800',
  };

  const Icon =
    toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? AlertCircle : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] w-[min(92vw,480px)]"
    >
      <div
        className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-2xl ${toneStyles[toast.tone]}`}
      >
        <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p className="text-sm font-medium leading-snug flex-1">{toast.text}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded-lg p-1 opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
