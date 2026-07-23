import { X } from 'lucide-react';

import type { ToastMessage } from '../types/domain';

export function ToastHost({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-4 right-4 z-50 grid gap-2 md:left-auto md:w-80">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="flex items-start justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-sm shadow-lg"
          role={toast.tone === 'error' ? 'alert' : 'status'}
        >
          <span
            className={
              toast.tone === 'error'
                ? 'text-error'
                : toast.tone === 'success'
                  ? 'text-success'
                  : 'text-text-primary'
            }
          >
            {toast.text}
          </span>
          <button
            type="button"
            className="rounded-md p-1 text-text-muted hover:bg-surface-secondary"
            onClick={() => onDismiss(toast.id)}
            aria-label="알림 닫기"
            title="알림 닫기"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
