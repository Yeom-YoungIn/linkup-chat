import { Bug, RotateCw, Trash2, Wifi, WifiOff } from 'lucide-react';
import { useState } from 'react';

import { Button } from '../components/Button';
import type { UseChatSocketResult } from '../socket/useChatSocket';

export function SocketDebugPanel({
  roomId,
  socket,
}: {
  roomId: number | null;
  socket: UseChatSocketResult;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-20 right-4 z-40 hidden md:block">
      {open ? (
        <section className="w-80 rounded-xl border border-border bg-surface p-4 text-xs shadow-lg" aria-label="Socket 개발 패널">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-text-primary">Socket Debug</h2>
            <button type="button" className="rounded-md p-1 text-text-secondary hover:bg-surface-secondary" onClick={() => setOpen(false)} aria-label="디버그 패널 닫기">
              닫기
            </button>
          </div>
          <dl className="grid grid-cols-[96px_1fr] gap-2 text-text-secondary">
            <dt>Status</dt>
            <dd className="text-text-primary">{socket.status}</dd>
            <dt>Socket ID</dt>
            <dd className="break-all text-text-primary">{socket.socketId ?? '-'}</dd>
            <dt>Namespace</dt>
            <dd>/chat</dd>
            <dt>Room</dt>
            <dd>{roomId ?? '-'}</dd>
            <dt>recovered</dt>
            <dd>{String(socket.recovered)}</dd>
            <dt>Reconnects</dt>
            <dd>{socket.reconnectCount}</dd>
            <dt>Last sync</dt>
            <dd>{socket.lastSyncAt ?? '-'}</dd>
            <dt>Typing</dt>
            <dd>{socket.typingUsers.map((user) => user.nickname).join(', ') || '-'}</dd>
            <dt>Online</dt>
            <dd>{socket.onlineUsers.filter((user) => user.status === 'ONLINE').length}</dd>
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button variant="secondary" className="min-h-9 px-2 text-xs" onClick={socket.disconnect}>
              <WifiOff size={14} /> 끊기
            </Button>
            <Button variant="secondary" className="min-h-9 px-2 text-xs" onClick={socket.reconnect}>
              <Wifi size={14} /> 연결
            </Button>
            <Button variant="secondary" className="min-h-9 px-2 text-xs" onClick={() => void socket.rejoinAndSync()}>
              <RotateCw size={14} /> 동기화
            </Button>
            <Button variant="ghost" className="min-h-9 px-2 text-xs" onClick={socket.clearDebugLog}>
              <Trash2 size={14} /> 로그 삭제
            </Button>
          </div>
          <ol className="mt-3 max-h-28 space-y-1 overflow-y-auto border-t border-border pt-2 text-text-muted">
            {socket.debugLog.map((entry) => (
              <li key={entry.id}>{entry.text}</li>
            ))}
          </ol>
        </section>
      ) : (
        <button
          type="button"
          className="grid size-11 place-items-center rounded-full border border-border bg-surface text-primary shadow-lg"
          onClick={() => setOpen(true)}
          aria-label="Socket 개발 패널 열기"
          title="Socket 개발 패널 열기"
        >
          <Bug size={20} />
        </button>
      )}
    </div>
  );
}
