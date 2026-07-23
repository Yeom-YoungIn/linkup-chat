export function formatTime(value: string): string {
  return new Intl.DateTimeFormat('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Seoul',
  }).format(new Date(value));
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'short',
    timeZone: 'Asia/Seoul',
  }).format(new Date(value));
}

export function initials(name: string): string {
  return name.trim().slice(0, 1).toUpperCase() || '?';
}

export function avatarColor(userId: number): string {
  const colors = ['bg-primary', 'bg-success', 'bg-warning', 'bg-error', 'bg-text-secondary'];
  return colors[Math.abs(userId) % colors.length] ?? colors[0];
}

export function toErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return '요청을 처리하지 못했습니다.';
}
