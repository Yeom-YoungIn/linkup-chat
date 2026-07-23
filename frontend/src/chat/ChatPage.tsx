import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut, MessageCircle, Plus, Search } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { Input } from '../components/Input';
import { StatusBadge } from '../components/StatusBadge';
import { ToastHost } from '../components/ToastHost';
import { clearLastRoomId, getLastRoomId, setLastRoomId } from '../lib/storage';
import { messageQueryKey, useChatSocket } from '../socket/useChatSocket';
import type { ChatRoom, LocalMessage, ToastMessage } from '../types/domain';
import { ChatHeader } from './ChatHeader';
import { MessageInput } from './MessageInput';
import { MessageList } from './MessageList';
import { SocketDebugPanel } from './SocketDebugPanel';

const roomsKey = ['rooms'] as const;

export function ChatPage() {
  const params = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, token, logout } = useAuth();
  const selectedRoomId = params.roomId ? Number(params.roomId) : null;
  const [search, setSearch] = useState('');
  const [roomName, setRoomName] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const roomsQuery = useQuery({
    queryKey: roomsKey,
    queryFn: () => api.rooms(),
  });

  const messagesQuery = useQuery({
    queryKey: selectedRoomId ? messageQueryKey(selectedRoomId) : ['messages', 'none'],
    queryFn: async () => {
      if (!selectedRoomId) return [];
      const messages = await api.messages(selectedRoomId);
      return messages.map<LocalMessage>((message) => ({ ...message, status: 'SENT' }));
    },
    enabled: Boolean(selectedRoomId),
  });

  const socket = useChatSocket(selectedRoomId, user, token);

  const selectedRoom = roomsQuery.data?.find((room) => room.id === selectedRoomId && room.joined) ?? null;
  const filteredRooms = useMemo(() => {
    const rooms = roomsQuery.data ?? [];
    const query = search.trim().toLowerCase();
    return query ? rooms.filter((room) => room.name.toLowerCase().includes(query)) : rooms;
  }, [roomsQuery.data, search]);

  useEffect(() => {
    if (!selectedRoomId) {
      const lastRoomId = getLastRoomId();
      if (lastRoomId && roomsQuery.data?.some((room) => room.id === lastRoomId)) {
        void navigate(`/chat/${lastRoomId}`, { replace: true });
      }
      return;
    }
    setLastRoomId(selectedRoomId);
  }, [navigate, roomsQuery.data, selectedRoomId]);

  useEffect(() => {
    if (selectedRoomId && roomsQuery.data && !selectedRoom) {
      clearLastRoomId();
      void navigate('/chat', { replace: true });
    }
  }, [navigate, roomsQuery.data, selectedRoom, selectedRoomId]);

  function pushToast(tone: ToastMessage['tone'], text: string) {
    const id = crypto.randomUUID();
    setToasts((items) => [...items, { id, tone, text }]);
    window.setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 3500);
  }

  const createRoomMutation = useMutation({
    mutationFn: (name: string) => api.createRoom(name),
    onSuccess: (room) => {
      queryClient.setQueryData<ChatRoom[]>(roomsKey, (rooms = []) => [...rooms, room]);
      setRoomName('');
      pushToast('success', '채팅방을 만들었습니다.');
      void navigate(`/chat/${room.id}`);
    },
    onError: () => pushToast('error', '채팅방을 만들지 못했습니다.'),
  });

  const joinRoomMutation = useMutation({
    mutationFn: (roomId: number) => api.joinRoom(roomId),
    onSuccess: (room) => {
      queryClient.setQueryData<ChatRoom[]>(roomsKey, (rooms = []) => {
        const exists = rooms.some((item) => item.id === room.id);
        return exists ? rooms.map((item) => (item.id === room.id ? room : item)) : [...rooms, room];
      });
      pushToast('success', '채팅방에 참여했습니다.');
      void navigate(`/chat/${room.id}`);
    },
    onError: () => pushToast('error', '채팅방에 참여하지 못했습니다.'),
  });

  const leaveRoomMutation = useMutation({
    mutationFn: async (roomId: number) => {
      await api.leaveRoom(roomId);
      return roomId;
    },
    onSuccess: (roomId) => {
      queryClient.setQueryData<ChatRoom[]>(roomsKey, (rooms = []) =>
        rooms.map((room) => (room.id === roomId ? { ...room, joined: false } : room)),
      );
      clearLastRoomId();
      pushToast('success', '채팅방을 나갔습니다.');
      void navigate('/chat');
    },
    onError: () => pushToast('error', '채팅방을 나가지 못했습니다.'),
  });

  function handleCreateRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = roomName.trim();
    if (name.length < 2 || name.length > 30) {
      pushToast('error', '방 이름은 2자 이상 30자 이하로 입력하세요.');
      return;
    }
    void createRoomMutation.mutate(name);
  }

  function handleLogout() {
    logout();
    queryClient.clear();
    void navigate('/login', { replace: true });
  }

  const showChatOnMobile = Boolean(selectedRoomId);

  return (
    <main className="flex h-screen min-h-dvh overflow-hidden bg-background text-text-primary">
      <aside className="hidden w-[72px] shrink-0 flex-col items-center border-r border-border bg-surface py-4 lg:flex">
        <Link
          to="/chat"
          className="grid size-11 place-items-center rounded-lg bg-primary-soft text-primary"
          aria-label="채팅 목록"
          title="채팅 목록"
        >
          <MessageCircle size={24} />
        </Link>
        <button
          type="button"
          className="mt-auto grid size-10 place-items-center rounded-lg text-text-secondary hover:bg-surface-secondary"
          onClick={handleLogout}
          aria-label="로그아웃"
          title="로그아웃"
        >
          <LogOut size={20} />
        </button>
      </aside>

      <section
        className={`${showChatOnMobile ? 'hidden md:flex' : 'flex'} w-full shrink-0 flex-col border-r border-border bg-surface md:w-[320px] lg:w-[304px]`}
        aria-label="채팅방 목록"
      >
        <div className="border-b border-border p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold">LinkUp</h1>
              <p className="text-sm text-text-secondary">{user?.nickname}님</p>
            </div>
            <button
              type="button"
              className="grid size-10 place-items-center rounded-lg text-text-secondary hover:bg-surface-secondary lg:hidden"
              onClick={handleLogout}
              aria-label="로그아웃"
              title="로그아웃"
            >
              <LogOut size={19} />
            </button>
          </div>
          <form className="mb-3 flex gap-2" onSubmit={handleCreateRoom}>
            <Input
              id="room-name"
              label="방 만들기"
              placeholder="새 방 이름"
              value={roomName}
              onChange={(event) => setRoomName(event.target.value)}
              minLength={2}
              maxLength={30}
            />
            <Button
              type="submit"
              className="mt-[26px] aspect-square px-0"
              loading={createRoomMutation.isPending}
              aria-label="방 만들기"
              title="방 만들기"
            >
              <Plus size={18} />
            </Button>
          </form>
          <label className="relative block">
            <span className="sr-only">채팅방 검색</span>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={16} />
            <input
              className="h-10 w-full rounded-lg border border-border bg-surface-secondary pl-9 pr-3 text-sm"
              placeholder="채팅방 검색"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </div>
        <RoomList
          rooms={filteredRooms}
          selectedRoomId={selectedRoomId}
          loading={roomsQuery.isLoading}
          error={roomsQuery.isError}
          onRetry={() => void roomsQuery.refetch()}
          onJoin={(roomId) => joinRoomMutation.mutate(roomId)}
        />
      </section>

      <section className={`${showChatOnMobile ? 'flex' : 'hidden md:flex'} min-w-0 flex-1 flex-col bg-background`}>
        {selectedRoom ? (
          <>
            <ChatHeader
              room={selectedRoom}
              status={socket.status}
              onlineUsers={socket.onlineUsers}
          onBack={() => {
            void navigate('/chat');
          }}
              onLeave={() => {
                if (window.confirm(`'${selectedRoom.name}' 방에서 나가시겠습니까?`)) {
                  leaveRoomMutation.mutate(selectedRoom.id);
                }
              }}
            />
            <ConnectionBanner status={socket.status} error={socket.connectError} onRetry={socket.reconnect} />
            <MessageList
              messages={messagesQuery.data ?? []}
              loading={messagesQuery.isLoading}
              currentUserId={user?.id ?? 0}
              typingUsers={socket.typingUsers}
              onRetryMessage={(message) => void socket.retryMessage(message)}
            />
            <MessageInput
              disabled={socket.status !== 'CONNECTED'}
              onTyping={socket.emitTyping}
              onSend={async (content) => {
                const response = await socket.sendMessage(content);
                if (!response.success) pushToast('error', response.message);
              }}
            />
          </>
        ) : (
          <EmptyState title="대화를 시작해보세요." description="채팅방을 선택하거나 새 방을 만들어 대화를 시작하세요." />
        )}
      </section>

      {import.meta.env.DEV ? <SocketDebugPanel roomId={selectedRoomId} socket={socket} /> : null}
      <ToastHost toasts={toasts} onDismiss={(id) => setToasts((items) => items.filter((item) => item.id !== id))} />
    </main>
  );
}

function RoomList({
  rooms,
  selectedRoomId,
  loading,
  error,
  onRetry,
  onJoin,
}: {
  rooms: ChatRoom[];
  selectedRoomId: number | null;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onJoin: (roomId: number) => void;
}) {
  if (loading) {
    return (
      <div className="space-y-2 p-3" role="status" aria-label="채팅방 목록 로딩">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="h-16 animate-pulse rounded-lg bg-surface-secondary" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        title="채팅방을 불러오지 못했습니다."
        description="서버 연결을 확인한 뒤 다시 시도하세요."
        action={<Button onClick={onRetry}>다시 시도</Button>}
      />
    );
  }

  if (rooms.length === 0) {
    return <EmptyState title="아직 채팅방이 없습니다." description="새 방을 만들면 목록에 표시됩니다." />;
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3">
      {rooms.map((room) => {
        const content = (
          <>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-text-primary">{room.name}</span>
            <span className="mt-1 block text-xs text-text-secondary">{room.joined ? '참여 중' : '참여 가능'}</span>
          </span>
          {room.joined && selectedRoomId === room.id ? (
            <StatusBadge status="CONNECTED" />
          ) : !room.joined ? (
            <button
              type="button"
              className="rounded-md border border-primary px-2 py-1 text-xs font-medium text-primary hover:bg-primary-soft"
              onClick={(event) => {
                event.preventDefault();
                onJoin(room.id);
              }}
            >
              참여하기
            </button>
          ) : null}
          </>
        );

        return room.joined ? (
          <Link
            key={room.id}
            to={`/chat/${room.id}`}
            className={`mb-2 flex min-h-16 items-center justify-between gap-3 rounded-lg px-3 py-3 text-left hover:bg-surface-secondary ${
              selectedRoomId === room.id ? 'bg-primary-soft' : ''
            }`}
          >
            {content}
          </Link>
        ) : (
          <div key={room.id} className="mb-2 flex min-h-16 items-center justify-between gap-3 rounded-lg px-3 py-3 text-left hover:bg-surface-secondary">
            {content}
          </div>
        );
      })}
    </div>
  );
}

function ConnectionBanner({
  status,
  error,
  onRetry,
}: {
  status: ReturnType<typeof useChatSocket>['status'];
  error: string | null;
  onRetry: () => void;
}) {
  if (status === 'CONNECTED') return null;
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border bg-primary-soft px-4 py-2 text-sm text-text-primary" role="status">
      <span>{status === 'ERROR' ? error ?? 'Socket 연결 오류가 발생했습니다.' : '다시 연결하는 중입니다. 콘텐츠는 유지됩니다.'}</span>
      <Button variant="secondary" className="min-h-8 px-3 py-1 text-xs" onClick={onRetry}>
        재연결
      </Button>
    </div>
  );
}
