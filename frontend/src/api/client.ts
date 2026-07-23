import type { ChatMessageResponse } from '@linkup/shared';

import { clearToken, getToken } from '../lib/storage';
import type { AuthResponse, ChatRoom, User } from '../types/domain';

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

interface RequestOptions extends RequestInit {
  auth?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');

  if (options.auth !== false) {
    const token = getToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    clearToken();
  }

  const text = await response.text();
  const body: unknown = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const message =
      body &&
      typeof body === 'object' &&
      'message' in body &&
      typeof body.message === 'string'
        ? body.message
        : '요청을 처리하지 못했습니다.';
    throw new Error(message);
  }

  return body as T;
}

export const api = {
  signup(payload: { email: string; password: string; nickname: string }) {
    return request<AuthResponse>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
      auth: false,
    });
  },
  login(payload: { email: string; password: string }) {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
      auth: false,
    });
  },
  me() {
    return request<User>('/auth/me');
  },
  rooms() {
    return request<ChatRoom[]>('/chat-rooms');
  },
  createRoom(name: string) {
    return request<ChatRoom>('/chat-rooms', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },
  joinRoom(roomId: number) {
    return request<ChatRoom>(`/chat-rooms/${roomId}/join`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  leaveRoom(roomId: number) {
    return request<void>(`/chat-rooms/${roomId}/leave`, {
      method: 'DELETE',
    });
  },
  messages(roomId: number, afterMessageId: number | null = null, limit = 100) {
    const params = new URLSearchParams({ limit: String(limit) });
    if (afterMessageId !== null) params.set('afterMessageId', String(afterMessageId));
    return request<ChatMessageResponse[]>(`/chat-rooms/${roomId}/messages?${params.toString()}`);
  },
};
