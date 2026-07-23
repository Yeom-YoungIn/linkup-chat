import type { ChatMessageResponse } from '@linkup/shared';

import type { LocalMessage } from '../types/domain';

export interface MessageGroup {
  key: string;
  senderId: number;
  senderNickname: string;
  dateKey: string;
  messages: LocalMessage[];
}

const GROUP_WINDOW_MS = 5 * 60 * 1000;

export function mergeMessages(current: LocalMessage[], incoming: LocalMessage): LocalMessage[] {
  const next = [...current];
  const index = next.findIndex(
    (message) =>
      (incoming.id > 0 && message.id === incoming.id) ||
      message.clientMessageId === incoming.clientMessageId,
  );

  if (index >= 0) {
    next[index] = { ...next[index], ...incoming, status: incoming.status };
  } else {
    next.push(incoming);
  }

  return next.sort((a, b) => {
    const aKey = a.id > 0 ? a.id : Number.MAX_SAFE_INTEGER;
    const bKey = b.id > 0 ? b.id : Number.MAX_SAFE_INTEGER;
    if (aKey !== bKey) return aKey - bKey;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}

export function fromServerMessage(message: ChatMessageResponse): LocalMessage {
  return { ...message, status: 'SENT' };
}

export function groupMessages(messages: LocalMessage[]): MessageGroup[] {
  return messages.reduce<MessageGroup[]>((groups, message) => {
    const createdAt = new Date(message.createdAt);
    const dateKey = createdAt.toDateString();
    const previous = groups.at(-1);
    const previousMessage = previous?.messages.at(-1);
    const withinWindow = previousMessage
      ? createdAt.getTime() - new Date(previousMessage.createdAt).getTime() <= GROUP_WINDOW_MS
      : false;

    if (
      previous &&
      previous.senderId === message.sender.id &&
      previous.dateKey === dateKey &&
      withinWindow
    ) {
      previous.messages.push(message);
      return groups;
    }

    groups.push({
      key: `${message.sender.id}-${message.createdAt}-${message.clientMessageId}`,
      senderId: message.sender.id,
      senderNickname: message.sender.nickname,
      dateKey,
      messages: [message],
    });
    return groups;
  }, []);
}

export function lastServerMessageId(messages: LocalMessage[]): number | null {
  const ids = messages.map((message) => message.id).filter((id) => id > 0);
  return ids.length > 0 ? Math.max(...ids) : null;
}
