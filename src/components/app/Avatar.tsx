import type { Account } from '@/api';

export function Avatar({ account, size = 40 }: { account: Pick<Account, 'name' | 'photo' | 'badge'>; size?: number }) {
  const initials = account.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      {account.photo ? (
        <img src={account.photo} alt="" className="h-full w-full rounded-full object-cover ring-2 ring-orange/60" />
      ) : (
        <span className="grid h-full w-full place-items-center rounded-full bg-gradient-to-br from-plasma to-orange-600 font-extrabold text-void ring-2 ring-orange/40" style={{ fontSize: size * 0.38 }}>
          {initials}
        </span>
      )}
      {account.badge && (
        <span className="absolute -bottom-1 -end-1 grid place-items-center rounded-full bg-deep ring-2 ring-void" style={{ width: size * 0.45, height: size * 0.45, fontSize: size * 0.25 }}>
          {account.badge}
        </span>
      )}
    </span>
  );
}
