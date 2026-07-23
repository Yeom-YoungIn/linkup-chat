import { Loader2 } from 'lucide-react';

export function LoadingSpinner({ label }: { label: string }) {
  return (
    <div className="inline-flex items-center gap-2 text-sm text-text-secondary" role="status">
      <Loader2 className="animate-spin text-primary" size={18} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
