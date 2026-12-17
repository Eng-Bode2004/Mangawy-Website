import { Star } from 'lucide-react';

export function Stars({ value, onChange, label }: { value: number; onChange?: (v: number) => void; label: string }) {
  return (
    <div className="flex items-center gap-1" role={onChange ? 'radiogroup' : undefined} aria-label={label}>
      {[1, 2, 3, 4, 5].map((i) => {
        const on = i <= value;
        const icon = <Star className={`h-6 w-6 ${on ? 'fill-plasma text-plasma' : 'text-ink-dim'}`} />;
        return onChange ? (
          <button key={i} type="button" role="radio" aria-checked={i === value} aria-label={String(i)} onClick={() => onChange(i === value ? 0 : i)} className="rounded transition hover:scale-110">
            {icon}
          </button>
        ) : (
          <span key={i}>{icon}</span>
        );
      })}
    </div>
  );
}
