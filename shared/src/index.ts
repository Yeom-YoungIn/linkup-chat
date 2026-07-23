export type SocketErrorCode =
  | 'UNAUTHORIZED'
  | 'INVALID_PAYLOAD'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_ACCESS_DENIED'
  | 'MESSAGE_NOT_FOUND'
  | 'INTERNAL_SERVER_ERROR';

export interface SocketErrorResponse {
  success: false;
  code: SocketErrorCode;
  message: string;
}

export interface MessageSender {
  id: number;
  nickname: string;
}

export interface ChatMessageResponse {
  id: number;
  roomId: number;
  clientMessageId: string;
  content: string;
  sender: MessageSender;
  createdAt: string;
}

export interface RoomJoinPayload {
  roomId: number;
}

export interface RoomLeavePayload {
  roomId: number;
}

export interface MessageSendPayload {
  roomId: number;
  clientMessageId: string;
  content: string;
}

export interface MessageSyncPayload {
  roomId: number;
  afterMessageId: number | null;
}

export interface TypingPayload {
  roomId: number;
}

export type RoomJoinAck =
  | { success: true; roomId: number }
  | SocketErrorResponse;

export type RoomLeaveAck = RoomJoinAck;

export type MessageSendAck =
  | {
      success: true;
      duplicated: boolean;
      message: ChatMessageResponse;
    }
  | SocketErrorResponse;

export type MessageSyncAck =
  | { success: true; messages: ChatMessageResponse[] }
  | SocketErrorResponse;

export interface TypingUpdatedEvent {
  roomId: number;
  userId: number;
  nickname: string;
  typing: boolean;
}

export interface PresenceUpdatedEvent {
  roomId: number;
  userId: number;
  nickname: string;
  status: 'ONLINE' | 'OFFLINE';
}

export interface ServerToClientEvents {
  'message:created': (message: ChatMessageResponse) => void;
  'typing:updated': (event: TypingUpdatedEvent) => void;
  'presence:updated': (event: PresenceUpdatedEvent) => void;
}

export interface ClientToServerEvents {
  'room:join': (payload: RoomJoinPayload, ack: (response: RoomJoinAck) => void) => void;
  'room:leave': (payload: RoomLeavePayload, ack: (response: RoomLeaveAck) => void) => void;
  'message:send': (payload: MessageSendPayload, ack: (response: MessageSendAck) => void) => void;
  'message:sync': (payload: MessageSyncPayload, ack: (response: MessageSyncAck) => void) => void;
  'typing:start': (payload: TypingPayload) => void;
  'typing:stop': (payload: TypingPayload) => void;
}

export interface SocketData {
  userId: number;
  email: string;
  nickname: string;
}
