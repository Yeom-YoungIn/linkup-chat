import type { InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | null;
}

export function Input({ id, label, error, className = '', ...props }: InputProps) {
  const errorId = error ? `${id}-error` : undefined;
  return (
    <label className="block" htmlFor={id}>
      <span className="mb-1.5 block text-sm font-medium text-text-primary">{label}</span>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={errorId}
        className={`h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-text-primary placeholder:text-text-muted disabled:bg-surface-secondary ${className}`}
        {...props}
      />
      {error ? (
        <span id={errorId} className="mt-1 block text-xs text-error">
          {error}
        </span>
      ) : null}
    </label>
  );
}
