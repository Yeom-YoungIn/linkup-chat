const TOKEN_KEY = 'linkup.accessToken';
const ROOM_KEY = 'linkup.lastRoomId';

export function getToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

export function getLastRoomId(): number | null {
  const raw = window.localStorage.getItem(ROOM_KEY);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export function setLastRoomId(roomId: number): void {
  window.localStorage.setItem(ROOM_KEY, String(roomId));
}

export function clearLastRoomId(): void {
  window.localStorage.removeItem(ROOM_KEY);
}
