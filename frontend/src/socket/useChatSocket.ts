import type {
  ChatMessageResponse,
  ClientToServerEvents,
  MessageSendAck,
  MessageSyncAck,
  PresenceUpdatedEvent,
  RoomJoinAck,
  ServerToClientEvents,
  TypingUpdatedEvent,
} from '@linkup/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';

import { fromServerMessage, lastServerMessageId, mergeMessages } from '../chat/messageUtils';
import type { LocalMessage, User } from '../types/domain';

export type SocketStatus = 'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'DISCONNECTED' | 'ERROR';
type ChatSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const SOCKET_ORIGIN = (import.meta.env.VITE_SOCKET_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const ACK_TIMEOUT_MS = 5000;

export interface DebugLogEntry {
  id: string;
  text: string;
}

export interface UseChatSocketResult {
  status: SocketStatus;
  socketId: string | null;
  recovered: boolean | null;
  reconnectCount: number;
  lastSyncAt: string | null;
  connectError: string | null;
  typingUsers: TypingUpdatedEvent[];
  onlineUsers: PresenceUpdatedEvent[];
  debugLog: DebugLogEntry[];
  sendMessage: (content: string, clientMessageId?: string) => Promise<MessageSendAck>;
  retryMessage: (message: LocalMessage) => Promise<void>;
  emitTyping: (typing: boolean) => void;
  reconnect: () => void;
  disconnect: () => void;
  rejoinAndSync: () => Promise<void>;
  clearDebugLog: () => void;
}

function messageQueryKey(roomId: number) {
  return ['messages', roomId] as const;
}

function socketAckError(message: string): MessageSendAck {
  return {
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    message,
  };
}

function uniqueTypingUsers(events: TypingUpdatedEvent[], event: TypingUpdatedEvent): TypingUpdatedEvent[] {
  const withoutUser = events.filter((item) => item.userId !== event.userId);
  return event.typing ? [...withoutUser, event] : withoutUser;
}

function uniquePresence(events: PresenceUpdatedEvent[], event: PresenceUpdatedEvent): PresenceUpdatedEvent[] {
  return [...events.filter((item) => item.userId !== event.userId), event];
}

export function useChatSocket(roomId: number | null, user: User | null, token: string | null): UseChatSocketResult {
  const queryClient = useQueryClient();
  const socketRef = useRef<ChatSocket | null>(null);
  const [status, setStatus] = useState<SocketStatus>('DISCONNECTED');
  const [socketId, setSocketId] = useState<string | null>(null);
  const [recovered, setRecovered] = useState<boolean | null>(null);
  const [reconnectCount, setReconnectCount] = useState(0);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<TypingUpdatedEvent[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<PresenceUpdatedEvent[]>([]);
  const [debugLog, setDebugLog] = useState<DebugLogEntry[]>([]);

  const appendLog = useCallback((text: string) => {
    setDebugLog((entries) => [...entries.slice(-49), { id: crypto.randomUUID(), text }]);
  }, []);

  const mergeServerMessage = useCallback(
    (message: ChatMessageResponse) => {
      queryClient.setQueryData<LocalMessage[]>(messageQueryKey(message.roomId), (current = []) =>
        mergeMessages(current, fromServerMessage(message)),
      );
    },
    [queryClient],
  );

  const syncRoom = useCallback(async () => {
    if (!roomId || !socketRef.current) return;
    const current = queryClient.getQueryData<LocalMessage[]>(messageQueryKey(roomId)) ?? [];
    const afterMessageId = lastServerMessageId(current);
    const response = await new Promise<MessageSyncAck>((resolve) => {
      socketRef.current?.timeout(ACK_TIMEOUT_MS).emit('message:sync', { roomId, afterMessageId }, (error, ack) => {
        if (error) {
          resolve({ success: false, code: 'INTERNAL_SERVER_ERROR', message: '동기화 응답 시간이 초과되었습니다.' });
          return;
        }
        resolve(ack);
      });
    });

    if (response.success) {
      queryClient.setQueryData<LocalMessage[]>(messageQueryKey(roomId), (currentMessages = []) =>
        response.messages.reduce(
          (merged, message) => mergeMessages(merged, fromServerMessage(message)),
          currentMessages,
        ),
      );
      const now = new Date().toISOString();
      setLastSyncAt(now);
      appendLog(`message:sync success after ${afterMessageId ?? 'none'}`);
    } else {
      appendLog(`message:sync failed ${response.code}`);
    }
  }, [appendLog, queryClient, roomId]);

  const joinRoom = useCallback(async () => {
    if (!roomId || !socketRef.current) return;
    const response = await new Promise<RoomJoinAck>((resolve) => {
      socketRef.current?.timeout(ACK_TIMEOUT_MS).emit('room:join', { roomId }, (error, ack) => {
        if (error) {
          resolve({ success: false, code: 'INTERNAL_SERVER_ERROR', message: '방 입장 응답 시간이 초과되었습니다.' });
          return;
        }
        resolve(ack);
      });
    });
    appendLog(response.success ? `room:join ${roomId}` : `room:join failed ${response.code}`);
  }, [appendLog, roomId]);

  const rejoinAndSync = useCallback(async () => {
    await joinRoom();
    await syncRoom();
  }, [joinRoom, syncRoom]);

  useEffect(() => {
    if (!token || !user) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      return;
    }

    queueMicrotask(() => setStatus('CONNECTING'));
    const socket: ChatSocket = io(`${SOCKET_ORIGIN}/chat`, {
      auth: { token },
      autoConnect: true,
      reconnection: true,
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setStatus('CONNECTED');
      setSocketId(socket.id ?? null);
      setRecovered(socket.recovered);
      setConnectError(null);
      appendLog(socket.recovered ? 'connect recovered' : 'connect fresh');
      if (!socket.recovered) {
        void rejoinAndSync();
      }
    });
    socket.io.on('reconnect_attempt', () => {
      setStatus('RECONNECTING');
      setReconnectCount((count) => count + 1);
    });
    socket.on('disconnect', (reason) => {
      setStatus(socket.io._reconnecting ? 'RECONNECTING' : 'DISCONNECTED');
      setSocketId(null);
      setTypingUsers([]);
      appendLog(`disconnect ${reason}`);
    });
    socket.on('connect_error', (error) => {
      setStatus('ERROR');
      setConnectError(error.message);
      appendLog(`connect_error ${error.message}`);
    });
    socket.on('message:created', mergeServerMessage);
    socket.on('typing:updated', (event) => {
      if (event.userId !== user.id && (!roomId || event.roomId === roomId)) {
        setTypingUsers((events) => uniqueTypingUsers(events, event));
      }
    });
    socket.on('presence:updated', (event) => {
      if (!roomId || event.roomId === roomId) {
        setOnlineUsers((events) => uniquePresence(events, event));
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [appendLog, mergeServerMessage, rejoinAndSync, roomId, token, user]);

  const sendMessage = useCallback(
    async (content: string, existingClientMessageId?: string): Promise<MessageSendAck> => {
      if (!roomId || !user) return socketAckError('선택한 방이 없습니다.');
      const clientMessageId = existingClientMessageId ?? crypto.randomUUID();
      const optimistic: LocalMessage = {
        id: 0,
        roomId,
        clientMessageId,
        content,
        sender: { id: user.id, nickname: user.nickname },
        createdAt: new Date().toISOString(),
        status: 'SENDING',
      };
      queryClient.setQueryData<LocalMessage[]>(messageQueryKey(roomId), (current = []) =>
        mergeMessages(current, optimistic),
      );

      const socket = socketRef.current;
      const response = !socket?.connected
        ? socketAckError('Socket 연결이 없어 메시지를 전송할 수 없습니다.')
        : await new Promise<MessageSendAck>((resolve) => {
          socket.timeout(ACK_TIMEOUT_MS).emit('message:send', { roomId, clientMessageId, content }, (error, ack) => {
            if (error) {
              resolve(socketAckError('ACK 시간이 초과되었습니다. 같은 ID로 다시 보낼 수 있습니다.'));
              return;
            }
            resolve(ack);
          });
        });

      queryClient.setQueryData<LocalMessage[]>(messageQueryKey(roomId), (current = []) => {
        if (response.success) {
          return mergeMessages(current, { ...response.message, status: 'SENT' });
        }
        return mergeMessages(current, { ...optimistic, status: 'FAILED', error: response.message });
      });
      appendLog(response.success ? `message:send ${clientMessageId}` : `message:send failed ${response.code}`);
      return response;
    },
    [appendLog, queryClient, roomId, user],
  );

  const retryMessage = useCallback(
    async (message: LocalMessage) => {
      await sendMessage(message.content, message.clientMessageId);
    },
    [sendMessage],
  );

  const emitTyping = useCallback(
    (typing: boolean) => {
      if (!roomId || status !== 'CONNECTED') return;
      socketRef.current?.emit(typing ? 'typing:start' : 'typing:stop', { roomId });
    },
    [roomId, status],
  );

  return useMemo(
    () => ({
      status,
      socketId,
      recovered,
      reconnectCount,
      lastSyncAt,
      connectError,
      typingUsers,
      onlineUsers,
      debugLog,
      sendMessage,
      retryMessage,
      emitTyping,
      reconnect: () => socketRef.current?.connect(),
      disconnect: () => socketRef.current?.disconnect(),
      rejoinAndSync,
      clearDebugLog: () => setDebugLog([]),
    }),
    [
      connectError,
      debugLog,
      emitTyping,
      lastSyncAt,
      onlineUsers,
      reconnectCount,
      recovered,
      rejoinAndSync,
      retryMessage,
      sendMessage,
      socketId,
      status,
      typingUsers,
    ],
  );
}

export { messageQueryKey };
