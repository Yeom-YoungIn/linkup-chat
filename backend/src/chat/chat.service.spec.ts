import { describe, expect, it, jest } from '@jest/globals';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';

import { ChatService } from './chat.service';
import { ChatMessage } from './entities/chat-message.entity';

const sender = { id: 1, email: 'a@example.com', nickname: 'A' };

const resolved = <T>(value: T) => jest.fn<() => Promise<T>>().mockResolvedValue(value);
const rejected = (error: Error) => jest.fn<() => Promise<never>>().mockRejectedValue(error);

const makeMessage = (id: number, clientMessageId: string): ChatMessage => {
  const message = new ChatMessage();
  message.id = id;
  message.roomId = 1;
  message.senderId = sender.id;
  message.clientMessageId = clientMessageId;
  message.content = 'hello';
  message.createdAt = new Date('2026-07-23T00:00:00.000Z');
  message.sender = {
    id: sender.id,
    email: sender.email,
    nickname: sender.nickname,
    password: 'redacted',
    createdAt: new Date(),
  };
  return message;
};

describe('ChatService', () => {
  it('lists every room with the current user membership state', async () => {
    const rooms = [
      { id: 2, name: 'open', createdAt: new Date() },
      { id: 1, name: 'joined', createdAt: new Date() },
    ];
    const service = new ChatService(
      {} as never,
      { find: resolved(rooms) } as never,
      { find: resolved([{ roomId: 1, userId: sender.id }]) } as never,
      {} as never,
    );

    await expect(service.listRooms(sender)).resolves.toEqual([
      { ...rooms[0], joined: false },
      { ...rooms[1], joined: true },
    ]);
  });

  it('returns a duplicated ACK shape when sender/clientMessageId already exists', async () => {
    const existing = makeMessage(11, '11111111-1111-4111-8111-111111111111');
    const service = new ChatService(
      { transaction: jest.fn() } as never,
      { findOneBy: resolved({ id: 1 }) } as never,
      { findOneBy: resolved({ id: 1 }) } as never,
      {
        findOne: resolved(existing),
      } as never,
    );

    await expect(
      service.storeMessage(1, sender, existing.clientMessageId, existing.content),
    ).resolves.toEqual({
      duplicated: true,
      message: {
        id: 11,
        roomId: 1,
        clientMessageId: existing.clientMessageId,
        content: 'hello',
        sender: { id: 1, nickname: 'A' },
        createdAt: '2026-07-23T00:00:00.000Z',
      },
    });
  });

  it('recovers a concurrent unique violation by re-reading the existing message', async () => {
    const duplicate = makeMessage(12, '22222222-2222-4222-8222-222222222222');
    const uniqueViolation = new QueryFailedError(
      'insert',
      [],
      Object.assign(new Error('duplicate key'), { code: '23505' }),
    );
    const messages = {
      findOne: jest
        .fn<() => Promise<ChatMessage | null>>()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(duplicate),
    };
    const service = new ChatService(
      { transaction: rejected(uniqueViolation) } as never,
      { findOneBy: resolved({ id: 1 }) } as never,
      { findOneBy: resolved({ id: 1 }) } as never,
      messages as never,
    );

    await expect(
      service.storeMessage(1, sender, duplicate.clientMessageId, duplicate.content),
    ).resolves.toMatchObject({
      duplicated: true,
      message: { id: 12, clientMessageId: duplicate.clientMessageId },
    });
  });

  it('requires membership before listing messages', async () => {
    const service = new ChatService(
      {} as never,
      { findOneBy: resolved({ id: 1 }) } as never,
      { findOneBy: resolved(null) } as never,
      {} as never,
    );

    await expect(service.listMessages(1, sender)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('reports missing rooms separately from access denial', async () => {
    const service = new ChatService(
      {} as never,
      { findOneBy: resolved(null) } as never,
      {} as never,
      {} as never,
    );

    await expect(service.assertMember(404, sender.id)).rejects.toBeInstanceOf(NotFoundException);
  });
});
