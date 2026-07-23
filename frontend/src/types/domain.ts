import type { ChatMessageResponse } from '@linkup/shared';

export interface User {
  id: number;
  email: string;
  nickname: string;
  createdAt?: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface ChatRoom {
  id: number;
  name: string;
  createdAt: string;
  joinedAt?: string;
}

export interface LocalMessage extends ChatMessageResponse {
  status: 'SENDING' | 'SENT' | 'FAILED';
  error?: string;
}

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}
