import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import { io, Socket } from 'socket.io-client';
import request from 'supertest';
import { DataSource } from 'typeorm';

import { AppModule } from '../src/app.module';
import { ChatMessage } from '../src/chat/entities/chat-message.entity';

interface TestUser {
  accessToken: string;
  user: {
    id: number;
    email: string;
    nickname: string;
  };
}

type AckResponse = Record<string, unknown>;

describe('Chat socket gateway (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let baseUrl: string;
  let httpServer: Parameters<typeof request>[0];
  const sockets: Socket[] = [];

  beforeAll(async () => {
    process.env.POSTGRES_HOST = process.env.POSTGRES_HOST ?? 'localhost';
    process.env.POSTGRES_PORT = process.env.POSTGRES_PORT ?? '5433';
    process.env.POSTGRES_USER = process.env.POSTGRES_USER ?? 'linkup';
    process.env.POSTGRES_PASSWORD = process.env.POSTGRES_PASSWORD ?? 'linkup';
    process.env.POSTGRES_DB = process.env.POSTGRES_DB ?? 'linkup';
    process.env.TYPEORM_MIGRATIONS_RUN = 'true';
    process.env.TYPEORM_SYNCHRONIZE = 'false';
    process.env.JWT_SECRET = 'linkup-e2e-secret-with-at-least-32-characters';

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    await app.listen(0);

    dataSource = app.get(DataSource);
    await dataSource.runMigrations();
    httpServer = app.getHttpServer() as Parameters<typeof request>[0];
    baseUrl = await app.getUrl();
  });

  beforeEach(async () => {
    disconnectSockets();
    await truncateTables();
  });

  afterAll(async () => {
    disconnectSockets();
    await app.close();
  });

  it('rejects socket connections without a token', async () => {
    await expect(connectAndWait(undefined)).rejects.toThrow('UNAUTHORIZED');
  });

  it('rejects socket connections with an invalid token', async () => {
    await expect(connectAndWait('not-a-jwt')).rejects.toThrow('UNAUTHORIZED');
  });

  it('accepts socket connections with a valid token', async () => {
    const alice = await signup('alice-valid');

    const socket = await connectAndWait(alice.accessToken);

    expect(socket.connected).toBe(true);
  });

  it('returns an access denied ACK when a nonmember joins a room', async () => {
    const { roomId, bob } = await createRoomFixture('nonmember');
    const socket = await connectAndWait(bob.accessToken);

    const ack = await emitAck(socket, 'room:join', { roomId });

    expect(ack).toMatchObject({ success: false, code: 'ROOM_ACCESS_DENIED' });
  });

  it('does not allow a nonmember to leave or emit state into an arbitrary room', async () => {
    const { roomId, bob } = await createRoomFixture('nonmember-leave');
    const socket = await connectAndWait(bob.accessToken);

    const ack = await emitAck(socket, 'room:leave', { roomId });

    expect(ack).toMatchObject({ success: false, code: 'ROOM_ACCESS_DENIED' });
  });

  it('rejects whitespace-only messages without storing them', async () => {
    const { roomId, alice } = await createRoomFixture('blank-message');
    const socket = await connectAndWait(alice.accessToken);
    await emitAck(socket, 'room:join', { roomId });

    const ack = await emitAck(socket, 'message:send', {
      roomId,
      clientMessageId: crypto.randomUUID(),
      content: '   ',
    });

    expect(ack).toMatchObject({ success: false, code: 'INVALID_PAYLOAD' });
    await expect(dataSource.getRepository(ChatMessage).count()).resolves.toBe(0);
  });

  it('emits created messages to sockets joined to the same room', async () => {
    const { roomId, alice, bob } = await createJoinedRoomFixture('same-room');
    const aliceSocket = await connectAndWait(alice.accessToken);
    const bobSocket = await connectAndWait(bob.accessToken);
    await emitAck(aliceSocket, 'room:join', { roomId });
    await emitAck(bobSocket, 'room:join', { roomId });
    const received = waitForEvent<Record<string, unknown>>(bobSocket, 'message:created');

    await emitAck(aliceSocket, 'message:send', {
      roomId,
      clientMessageId: crypto.randomUUID(),
      content: 'hello bob',
    });

    await expect(received).resolves.toMatchObject({ roomId, content: 'hello bob' });
  });

  it('does not emit created messages to sockets joined to a different room', async () => {
    const { roomId, alice } = await createRoomFixture('different-room-a');
    const { roomId: otherRoomId, alice: charlie } = await createRoomFixture('different-room-b');
    const aliceSocket = await connectAndWait(alice.accessToken);
    const charlieSocket = await connectAndWait(charlie.accessToken);
    await emitAck(aliceSocket, 'room:join', { roomId });
    await emitAck(charlieSocket, 'room:join', { roomId: otherRoomId });
    const unexpected = waitForEvent(charlieSocket, 'message:created', 150);

    await emitAck(aliceSocket, 'message:send', {
      roomId,
      clientMessageId: crypto.randomUUID(),
      content: 'room one only',
    });

    await expect(unexpected).rejects.toThrow('message:created timeout');
  });

  it('stores one database row when the same clientMessageId is sent twice', async () => {
    const { roomId, alice } = await createRoomFixture('duplicate-row');
    const socket = await connectAndWait(alice.accessToken);
    await emitAck(socket, 'room:join', { roomId });
    const clientMessageId = crypto.randomUUID();

    await emitAck(socket, 'message:send', { roomId, clientMessageId, content: 'once' });
    await emitAck(socket, 'message:send', { roomId, clientMessageId, content: 'once again' });

    await expect(
      dataSource.getRepository(ChatMessage).countBy({ senderId: alice.user.id, clientMessageId }),
    ).resolves.toBe(1);
  });

  it('returns the message send ACK contract for accepted messages', async () => {
    const { roomId, alice } = await createRoomFixture('ack-contract');
    const socket = await connectAndWait(alice.accessToken);
    await emitAck(socket, 'room:join', { roomId });
    const clientMessageId = crypto.randomUUID();

    const ack = await emitAck(socket, 'message:send', {
      roomId,
      clientMessageId,
      content: 'ack shape',
    });

    expect(ack).toMatchObject({
      success: true,
      duplicated: false,
      message: { roomId, clientMessageId, content: 'ack shape' },
    });
  });

  it('returns messages in ascending server id order during sync', async () => {
    const { roomId, alice } = await createRoomFixture('sync-order');
    const socket = await connectAndWait(alice.accessToken);
    await emitAck(socket, 'room:join', { roomId });
    await emitAck(socket, 'message:send', {
      roomId,
      clientMessageId: crypto.randomUUID(),
      content: 'first',
    });
    await emitAck(socket, 'message:send', {
      roomId,
      clientMessageId: crypto.randomUUID(),
      content: 'second',
    });

    const ack = await emitAck(socket, 'message:sync', { roomId, afterMessageId: 0 });

    expect((ack.messages as Array<{ content: string }>).map((message) => message.content)).toEqual([
      'first',
      'second',
    ]);
  });

  it('syncs messages created while a socket was disconnected', async () => {
    const { roomId, alice, bob } = await createJoinedRoomFixture('resync');
    const aliceSocket = await connectAndWait(alice.accessToken);
    const bobSocket = await connectAndWait(bob.accessToken);
    await emitAck(aliceSocket, 'room:join', { roomId });
    await emitAck(bobSocket, 'room:join', { roomId });
    const firstAck = await emitAck(aliceSocket, 'message:send', {
      roomId,
      clientMessageId: crypto.randomUUID(),
      content: 'before disconnect',
    });
    bobSocket.disconnect();
    await emitAck(aliceSocket, 'message:send', {
      roomId,
      clientMessageId: crypto.randomUUID(),
      content: 'missed while offline',
    });
    const reconnectedBob = await connectAndWait(bob.accessToken);
    await emitAck(reconnectedBob, 'room:join', { roomId });

    const syncAck = await emitAck(reconnectedBob, 'message:sync', {
      roomId,
      afterMessageId: (firstAck.message as { id: number }).id,
    });

    expect(syncAck).toMatchObject({
      success: true,
      messages: [{ content: 'missed while offline' }],
    });
  });

  it('does not emit offline presence until the same user disconnects their last socket', async () => {
    const { roomId, alice, bob } = await createJoinedRoomFixture('presence');
    const observer = await connectAndWait(alice.accessToken);
    await emitAck(observer, 'room:join', { roomId });
    const bobOne = await connectAndWait(bob.accessToken);
    const bobTwo = await connectAndWait(bob.accessToken);
    await emitAck(bobOne, 'room:join', { roomId });
    await emitAck(bobTwo, 'room:join', { roomId });
    const firstDisconnect = waitForOfflinePresence(observer, bob.user.id, 150);

    bobOne.disconnect();

    await expect(firstDisconnect).rejects.toThrow('presence:updated timeout');

    const lastDisconnect = waitForOfflinePresence(observer, bob.user.id);
    bobTwo.disconnect();

    await expect(lastDisconnect).resolves.toMatchObject({
      roomId,
      userId: bob.user.id,
      status: 'OFFLINE',
    });
  });

  async function signup(label: string): Promise<TestUser> {
    const response = await request(httpServer)
      .post('/auth/signup')
      .send({
        email: `${label}-${crypto.randomUUID()}@example.com`,
        password: 'password123',
        nickname: label.slice(0, 30),
      })
      .expect(201);
    return response.body as TestUser;
  }

  async function createRoom(owner: TestUser, label: string): Promise<number> {
    const response = await request(httpServer)
      .post('/chat-rooms')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: label.slice(0, 30) })
      .expect(201);
    const body = response.body as { id: number };
    return body.id;
  }

  async function joinRoom(roomId: number, user: TestUser): Promise<void> {
    await request(httpServer)
      .post(`/chat-rooms/${roomId}/join`)
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(201);
  }

  async function createRoomFixture(label: string) {
    const alice = await signup(`${label}-alice`);
    const bob = await signup(`${label}-bob`);
    const roomId = await createRoom(alice, `${label}-room`);
    return { roomId, alice, bob };
  }

  async function createJoinedRoomFixture(label: string) {
    const fixture = await createRoomFixture(label);
    await joinRoom(fixture.roomId, fixture.bob);
    return fixture;
  }

  async function connectAndWait(token: string | undefined): Promise<Socket> {
    const socket = io(`${baseUrl}/chat`, {
      auth: token ? { token } : {},
      reconnection: false,
      forceNew: true,
      transports: ['websocket'],
    });
    sockets.push(socket);

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        cleanup();
        reject(new Error('connect timeout'));
      }, 1000);

      const cleanup = () => {
        clearTimeout(timeout);
        socket.off('connect', onConnect);
        socket.off('connect_error', onConnectError);
      };
      const onConnect = () => {
        cleanup();
        resolve(socket);
      };
      const onConnectError = (error: Error) => {
        cleanup();
        socket.disconnect();
        reject(error);
      };

      socket.once('connect', onConnect);
      socket.once('connect_error', onConnectError);
    });
  }

  function emitAck(socket: Socket, event: string, payload: Record<string, unknown>): Promise<AckResponse> {
    return new Promise((resolve, reject) => {
      socket.timeout(1000).emit(event, payload, (error: Error | null, response: AckResponse) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(response);
      });
    });
  }

  function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 1000): Promise<T> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        socket.off(event, onEvent);
        reject(new Error(`${event} timeout`));
      }, timeoutMs);
      const onEvent = (payload: T) => {
        clearTimeout(timeout);
        socket.off(event, onEvent);
        resolve(payload);
      };
      socket.on(event, onEvent);
    });
  }

  function waitForOfflinePresence(socket: Socket, userId: number, timeoutMs = 1000) {
    return new Promise<Record<string, unknown>>((resolve, reject) => {
      const timeout = setTimeout(() => {
        socket.off('presence:updated', onPresence);
        reject(new Error('presence:updated timeout'));
      }, timeoutMs);
      const onPresence = (payload: Record<string, unknown>) => {
        if (payload.userId !== userId || payload.status !== 'OFFLINE') {
          return;
        }
        clearTimeout(timeout);
        socket.off('presence:updated', onPresence);
        resolve(payload);
      };
      socket.on('presence:updated', onPresence);
    });
  }

  async function truncateTables() {
    await dataSource.query(
      'TRUNCATE TABLE "chat_messages", "chat_room_members", "chat_rooms", "users" RESTART IDENTITY CASCADE',
    );
  }

  function disconnectSockets() {
    while (sockets.length > 0) {
      sockets.pop()?.disconnect();
    }
  }
});
