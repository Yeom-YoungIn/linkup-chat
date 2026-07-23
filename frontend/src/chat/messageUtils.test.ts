import { describe, expect, it } from 'vitest';

import type { LocalMessage } from '../types/domain';
import { groupMessages, mergeMessages } from './messageUtils';

function message(overrides: Partial<LocalMessage>): LocalMessage {
  return {
    id: 1,
    roomId: 1,
    clientMessageId: 'client-1',
    content: 'hello',
    sender: { id: 1, nickname: '민수' },
    createdAt: '2026-07-23T00:00:00.000Z',
    status: 'SENT',
    ...overrides,
  };
}

describe('messageUtils', () => {
  it('merges optimistic and server messages by clientMessageId', () => {
    const optimistic = message({ id: 0, status: 'SENDING' });
    const server = message({ id: 10, status: 'SENT' });

    expect(mergeMessages([optimistic], server)).toEqual([server]);
  });

  it('keeps messages ordered by server id before local pending messages', () => {
    const pending = message({ id: 0, clientMessageId: 'pending', createdAt: '2026-07-23T00:03:00.000Z' });
    const older = message({ id: 2, clientMessageId: 'older' });
    const newer = message({ id: 5, clientMessageId: 'newer' });

    expect(mergeMessages([pending, newer], older).map((item) => item.clientMessageId)).toEqual([
      'older',
      'newer',
      'pending',
    ]);
  });

  it('groups same sender messages inside five minutes', () => {
    const groups = groupMessages([
      message({ id: 1, clientMessageId: 'a', createdAt: '2026-07-23T00:00:00.000Z' }),
      message({ id: 2, clientMessageId: 'b', createdAt: '2026-07-23T00:04:00.000Z' }),
      message({ id: 3, clientMessageId: 'c', createdAt: '2026-07-23T00:10:00.000Z' }),
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0]?.messages).toHaveLength(2);
  });
});
