import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {error ? <span className="mt-1.5 block text-sm font-semibold text-magenta">{error}</span> : hint ? <span className="mt-1.5 block text-sm text-ink-dim">{hint}</span> : null}
    </label>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const { invalid, className = '', ...rest } = props;
  return <input {...rest} aria-invalid={invalid || undefined} className={`field ${invalid ? 'border-magenta/70' : ''} ${className}`} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  const { invalid, className = '', ...rest } = props;
  return <textarea {...rest} aria-invalid={invalid || undefined} className={`field min-h-[110px] resize-y ${invalid ? 'border-magenta/70' : ''} ${className}`} />;
}
