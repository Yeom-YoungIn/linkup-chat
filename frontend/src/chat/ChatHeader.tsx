import type { PresenceUpdatedEvent } from '@linkup/shared';
import { ArrowLeft, LogOut } from 'lucide-react';

import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import type { SocketStatus } from '../socket/useChatSocket';
import type { ChatRoom } from '../types/domain';

export function ChatHeader({
  room,
  status,
  onlineUsers,
  onBack,
  onLeave,
}: {
  room: ChatRoom;
  status: SocketStatus;
  onlineUsers: PresenceUpdatedEvent[];
  onBack: () => void;
  onLeave: () => void;
}) {
  const onlineCount = onlineUsers.filter((user) => user.status === 'ONLINE').length;

  return (
    <header className="flex min-h-16 items-center justify-between gap-3 border-b border-border bg-surface px-3 md:px-5">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          className="grid size-10 place-items-center rounded-lg text-text-secondary hover:bg-surface-secondary md:hidden"
          onClick={onBack}
          aria-label="채팅방 목록으로 돌아가기"
          title="채팅방 목록으로 돌아가기"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold text-text-primary">{room.name}</h2>
          <p className="text-xs text-text-secondary">{onlineCount > 0 ? `${onlineCount}명 온라인` : '온라인 상태 대기 중'}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <StatusBadge status={status} />
        <Button variant="ghost" className="px-2" onClick={onLeave} aria-label="채팅방 나가기" title="채팅방 나가기">
          <LogOut size={18} />
        </Button>
      </div>
    </header>
  );
}
