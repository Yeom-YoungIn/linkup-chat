import { avatarColor, initials } from '../lib/format';

export function Avatar({ userId, name, className = '' }: { userId: number; name: string; className?: string }) {
  return (
    <span
      className={`inline-grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold text-white ${avatarColor(userId)} ${className}`}
      aria-label={`${name} 아바타`}
      title={name}
    >
      {initials(name)}
    </span>
  );
}
