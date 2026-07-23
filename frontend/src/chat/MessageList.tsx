import type { TypingUpdatedEvent } from '@linkup/shared';
import { AlertTriangle, Check, Loader2, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { formatDate, formatTime } from '../lib/format';
import type { LocalMessage } from '../types/domain';
import { groupMessages } from './messageUtils';

export function MessageList({
  messages,
  loading,
  currentUserId,
  typingUsers,
  onRetryMessage,
}: {
  messages: LocalMessage[];
  loading: boolean;
  currentUserId: number;
  typingUsers: TypingUpdatedEvent[];
  onRetryMessage: (message: LocalMessage) => void;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [newMessageCount, setNewMessageCount] = useState(0);
  const groups = useMemo(() => groupMessages(messages), [messages]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    if (atBottom) {
      element.scrollTop = element.scrollHeight;
      window.requestAnimationFrame(() => setNewMessageCount(0));
    } else {
      window.requestAnimationFrame(() => setNewMessageCount((count) => count + 1));
    }
  }, [atBottom, messages.length]);

  function scrollToBottom() {
    const element = scrollRef.current;
    if (!element) return;
    element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' });
    setNewMessageCount(0);
  }

  function handleScroll() {
    const element = scrollRef.current;
    if (!element) return;
    setAtBottom(element.scrollHeight - element.scrollTop - element.clientHeight < 80);
  }

  if (loading) {
    return (
      <div className="min-h-0 flex-1 space-y-3 overflow-hidden p-4" role="status" aria-label="메시지 로딩">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className={`h-14 animate-pulse rounded-2xl bg-surface-secondary ${index % 2 ? 'ml-auto w-2/5' : 'w-1/2'}`} />
        ))}
      </div>
    );
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div ref={scrollRef} className="h-full overflow-y-auto px-4 py-5" onScroll={handleScroll}>
        {messages.length === 0 ? (
          <EmptyState title="아직 메시지가 없습니다." description="첫 메시지를 보내 대화를 시작하세요." />
        ) : (
          <div className="space-y-5">
            {groups.map((group, groupIndex) => {
              const previous = groups[groupIndex - 1];
              const showDate = !previous || previous.dateKey !== group.dateKey;
              return (
                <div key={group.key}>
                  {showDate ? (
                    <div className="mb-4 flex justify-center">
                      <span className="rounded-full bg-surface-secondary px-3 py-1 text-xs text-text-secondary">
                        {formatDate(group.messages[0]?.createdAt ?? new Date().toISOString())}
                      </span>
                    </div>
                  ) : null}
                  <MessageGroupView group={group} currentUserId={currentUserId} onRetryMessage={onRetryMessage} />
                </div>
              );
            })}
          </div>
        )}
        <TypingIndicator users={typingUsers} />
      </div>
      {!atBottom && newMessageCount > 0 ? (
        <Button className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full" onClick={scrollToBottom}>
          새 메시지 {newMessageCount}개
        </Button>
      ) : null}
    </div>
  );
}

function MessageGroupView({
  group,
  currentUserId,
  onRetryMessage,
}: {
  group: ReturnType<typeof groupMessages>[number];
  currentUserId: number;
  onRetryMessage: (message: LocalMessage) => void;
}) {
  const own = group.senderId === currentUserId;

  return (
    <div className={`flex gap-2 ${own ? 'justify-end' : 'justify-start'}`}>
      {!own ? <Avatar userId={group.senderId} name={group.senderNickname} /> : null}
      <div className={`max-w-[80%] md:max-w-[65%] ${own ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
        {!own ? <span className="px-1 text-xs font-medium text-text-secondary">{group.senderNickname}</span> : null}
        {group.messages.map((message) => (
          <article key={message.clientMessageId} className={`flex items-end gap-2 ${own ? 'flex-row-reverse' : ''}`}>
            <p
              className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm leading-6 ${
                own ? 'bg-primary text-white' : 'bg-surface-secondary text-text-primary'
              } ${message.status === 'SENDING' ? 'opacity-70' : ''}`}
            >
              {message.content}
            </p>
            <MessageStatus message={message} own={own} onRetry={() => onRetryMessage(message)} />
          </article>
        ))}
      </div>
    </div>
  );
}

function MessageStatus({ message, own, onRetry }: { message: LocalMessage; own: boolean; onRetry: () => void }) {
  if (!own) {
    return <time className="text-[11px] text-text-muted">{formatTime(message.createdAt)}</time>;
  }

  if (message.status === 'SENDING') {
    return <Loader2 className="animate-spin text-text-muted" size={14} aria-label="전송 중" />;
  }
  if (message.status === 'FAILED') {
    return (
      <span className="flex items-center gap-1 text-error">
        <AlertTriangle size={14} aria-label="전송 실패" />
        <button type="button" className="rounded p-1 hover:bg-surface-secondary" onClick={onRetry} aria-label="같은 메시지 다시 보내기" title="같은 메시지 다시 보내기">
          <RotateCcw size={14} />
        </button>
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1 text-[11px] text-text-muted">
      <Check size={14} aria-label="전송됨" />
      {formatTime(message.createdAt)}
    </span>
  );
}

function TypingIndicator({ users }: { users: TypingUpdatedEvent[] }) {
  const visible = users.filter((event) => event.typing).slice(0, 3);
  let text = '';
  if (visible.length === 1) text = `${visible[0]?.nickname}님이 입력 중입니다.`;
  if (visible.length === 2) text = `${visible[0]?.nickname}님과 ${visible[1]?.nickname}님이 입력 중입니다.`;
  if (users.length >= 3) text = `${visible[0]?.nickname}님 외 ${users.length - 1}명이 입력 중입니다.`;

  return (
    <div className="min-h-8 pt-3 text-sm text-text-secondary" aria-live="polite">
      {text}
    </div>
  );
}
