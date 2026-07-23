import { SendHorizonal } from 'lucide-react';
import { KeyboardEvent, useEffect, useRef, useState } from 'react';

import { Button } from '../components/Button';

const MAX_LENGTH = 2000;

export function MessageInput({
  disabled,
  onSend,
  onTyping,
}: {
  disabled: boolean;
  onSend: (content: string) => Promise<void>;
  onTyping: (typing: boolean) => void;
}) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const typingTimerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const composingRef = useRef(false);
  const canSend = draft.trim().length > 0 && !disabled && !sending;

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      onTyping(false);
    };
  }, [onTyping]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 144)}px`;
  }, [draft]);

  function handleTyping(value: string) {
    setDraft(value.slice(0, MAX_LENGTH));
    onTyping(true);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => onTyping(false), 1200);
  }

  async function submit() {
    const content = draft.trim();
    if (!content || disabled) return;
    setDraft('');
    setSending(true);
    onTyping(false);
    try {
      await onSend(content);
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (composingRef.current || event.nativeEvent.isComposing || event.keyCode === 229) {
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void submit();
    }
  }

  return (
    <form
      className="border-t border-border bg-surface p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">메시지 입력</span>
          <textarea
            ref={textareaRef}
            className="max-h-36 min-h-11 w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-sm leading-6 text-text-primary placeholder:text-text-muted disabled:bg-surface-secondary"
            placeholder={disabled ? '연결 후 메시지를 보낼 수 있습니다.' : '메시지를 입력하세요.'}
            value={draft}
            maxLength={MAX_LENGTH}
            rows={1}
            disabled={disabled}
            onChange={(event) => handleTyping(event.target.value)}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => {
              composingRef.current = true;
            }}
            onCompositionEnd={() => {
              composingRef.current = false;
            }}
          />
        </label>
        <Button type="submit" className="aspect-square px-0" disabled={!canSend} loading={sending} aria-label="메시지 보내기" title="메시지 보내기">
          <SendHorizonal size={18} />
        </Button>
      </div>
      {draft.length > 1800 ? <p className="mt-1 text-right text-xs text-warning">{draft.length}/{MAX_LENGTH}</p> : null}
    </form>
  );
}
