import { Logger, UsePipes, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import {
  ClientToServerEvents,
  MessageSendAck,
  MessageSyncAck,
  PresenceUpdatedEvent,
  RoomJoinAck,
  ServerToClientEvents,
  SocketData,
  TypingUpdatedEvent,
} from '@linkup/shared';
import { Server, Socket } from 'socket.io';

import { AuthService } from '../auth/auth.service';
import { AuthUser, JwtPayload } from '../auth/auth.types';
import { socketError } from '../common/socket-errors';
import { validateSocketPayload } from '../common/validate-socket-payload';
import { corsOrigins } from '../config/runtime-config';
import { chatRoomName } from './chat-room-name';
import { ChatService } from './chat.service';
import {
  MessageSendPayloadDto,
  MessageSyncPayloadDto,
  RoomPayloadDto,
} from './dto/socket-payload.dto';
import { PresenceService } from './presence/presence.service';

type ChatSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type ChatServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

@WebSocketGateway({
  namespace: '/chat',
  cors: {
    origin: (origin, callback) => {
      const allowed = corsOrigins();
      callback(null, !origin || allowed.includes(origin));
    },
    credentials: true,
  },
  connectionStateRecovery: {
    maxDisconnectionDuration: 2 * 60 * 1000,
    skipMiddlewares: false,
  },
})
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class ChatGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(ChatGateway.name);

  @WebSocketServer()
  server!: ChatServer;

  constructor(
    private readonly chat: ChatService,
    private readonly presence: PresenceService,
    private readonly jwt: JwtService,
    private readonly auth: AuthService,
  ) {}

  afterInit(server: ChatServer) {
    server.use((client, next) => {
      void this.authenticate(client)
        .then((user) => {
          client.data.userId = user.id;
          client.data.email = user.email;
          client.data.nickname = user.nickname;
          next();
        })
        .catch(() => {
          next(new Error('UNAUTHORIZED'));
        });
    });
  }

  handleConnection(client: ChatSocket) {
    this.presence.connect(client.data.userId, client.id);
  }

  handleDisconnect(client: ChatSocket) {
    if (!client.data.userId) {
      return;
    }

    const result = this.presence.disconnect(client.data.userId, client.id);
    for (const roomId of result.typingRooms) {
      this.emitTyping(roomId, client.data, false);
    }
    if (result.offline) {
      for (const roomId of result.rooms) {
        this.emitPresence(roomId, client.data, 'OFFLINE');
      }
    }
  }

  @SubscribeMessage('room:join')
  async join(
    @ConnectedSocket() client: ChatSocket,
    @MessageBody() payload: unknown,
  ): Promise<RoomJoinAck> {
    const dto = await validateSocketPayload(RoomPayloadDto, payload);
    if (!dto) {
      return socketError('INVALID_PAYLOAD', 'Invalid room payload');
    }

    try {
      await this.chat.assertMember(dto.roomId, client.data.userId);
      await client.join(chatRoomName(dto.roomId));
      const becameOnline = this.presence.joinRoom(
        client.data.userId,
        client.id,
        dto.roomId,
      );
      if (becameOnline) {
        this.emitPresence(dto.roomId, client.data, 'ONLINE');
      }
      return { success: true, roomId: dto.roomId };
    } catch (error) {
      return this.toSocketError(error);
    }
  }

  @SubscribeMessage('room:leave')
  async leave(
    @ConnectedSocket() client: ChatSocket,
    @MessageBody() payload: unknown,
  ): Promise<RoomJoinAck> {
    const dto = await validateSocketPayload(RoomPayloadDto, payload);
    if (!dto) {
      return socketError('INVALID_PAYLOAD', 'Invalid room payload');
    }

    try {
      await this.chat.assertMember(dto.roomId, client.data.userId);
      if (!this.presence.isSocketInRoom(client.id, dto.roomId)) {
        return { success: true, roomId: dto.roomId };
      }
      await client.leave(chatRoomName(dto.roomId));
      const becameOffline = this.presence.leaveRoom(
        client.data.userId,
        client.id,
        dto.roomId,
      );
      this.emitTyping(dto.roomId, client.data, false);
      if (becameOffline) {
        this.emitPresence(dto.roomId, client.data, 'OFFLINE');
      }
      return { success: true, roomId: dto.roomId };
    } catch (error) {
      return this.toSocketError(error);
    }
  }

  @SubscribeMessage('message:send')
  async sendMessage(
    @ConnectedSocket() client: ChatSocket,
    @MessageBody() payload: unknown,
  ): Promise<MessageSendAck> {
    const dto = await validateSocketPayload(MessageSendPayloadDto, payload);
    if (!dto) {
      return socketError('INVALID_PAYLOAD', 'Invalid message payload');
    }

    try {
      const result = await this.chat.storeMessage(
        dto.roomId,
        this.socketUser(client),
        dto.clientMessageId,
        dto.content,
      );
      if (!result.duplicated) {
        this.server.to(chatRoomName(dto.roomId)).emit('message:created', result.message);
      }
      return { success: true, duplicated: result.duplicated, message: result.message };
    } catch (error) {
      return this.toSocketError(error);
    }
  }

  @SubscribeMessage('message:sync')
  async syncMessages(
    @ConnectedSocket() client: ChatSocket,
    @MessageBody() payload: unknown,
  ): Promise<MessageSyncAck> {
    const dto = await validateSocketPayload(MessageSyncPayloadDto, payload);
    if (!dto) {
      return socketError('INVALID_PAYLOAD', 'Invalid sync payload');
    }

    try {
      const messages = await this.chat.syncMessages(
        dto.roomId,
        this.socketUser(client),
        dto.afterMessageId ?? 0,
      );
      return { success: true, messages };
    } catch (error) {
      return this.toSocketError(error);
    }
  }

  @SubscribeMessage('typing:start')
  async startTyping(@ConnectedSocket() client: ChatSocket, @MessageBody() payload: unknown) {
    const dto = await validateSocketPayload(RoomPayloadDto, payload);
    if (!dto || !this.presence.isSocketInRoom(client.id, dto.roomId)) {
      return;
    }
    this.presence.startTyping(client.id, dto.roomId);
    this.emitTyping(dto.roomId, client.data, true);
  }

  @SubscribeMessage('typing:stop')
  async stopTyping(@ConnectedSocket() client: ChatSocket, @MessageBody() payload: unknown) {
    const dto = await validateSocketPayload(RoomPayloadDto, payload);
    if (!dto || !this.presence.isSocketInRoom(client.id, dto.roomId)) {
      return;
    }
    this.presence.stopTyping(client.id, dto.roomId);
    this.emitTyping(dto.roomId, client.data, false);
  }

  private async authenticate(client: ChatSocket): Promise<AuthUser> {
    const auth = client.handshake.auth as Record<string, unknown>;
    const token = auth.token;
    if (typeof token !== 'string' || token.length === 0) {
      throw new Error('Missing socket token');
    }

    const payload = await this.jwt.verifyAsync<JwtPayload>(token);
    const user = await this.auth.validatePayload(payload);
    if (!user) {
      throw new Error('Invalid socket token');
    }
    return user;
  }

  private socketUser(client: ChatSocket): AuthUser {
    return {
      id: client.data.userId,
      email: client.data.email,
      nickname: client.data.nickname,
    };
  }

  private emitTyping(roomId: number, data: SocketData, typing: boolean) {
    const event: TypingUpdatedEvent = {
      roomId,
      userId: data.userId,
      nickname: data.nickname,
      typing,
    };
    this.server.to(chatRoomName(roomId)).emit('typing:updated', event);
  }

  private emitPresence(roomId: number, data: SocketData, status: PresenceUpdatedEvent['status']) {
    const event: PresenceUpdatedEvent = {
      roomId,
      userId: data.userId,
      nickname: data.nickname,
      status,
    };
    this.server.to(chatRoomName(roomId)).emit('presence:updated', event);
  }

  private toSocketError(error: unknown) {
    const name = error instanceof Error ? error.name : '';
    if (name === 'NotFoundException') {
      return socketError('ROOM_NOT_FOUND', 'Room not found');
    }
    if (name === 'ForbiddenException') {
      return socketError('ROOM_ACCESS_DENIED', 'Room access denied');
    }
    this.logger.error('Socket handler failed', error);
    return socketError('INTERNAL_SERVER_ERROR', 'Internal server error');
  }
}
