import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ChatMessageResponse } from '@linkup/shared';
import { DataSource, MoreThan, QueryFailedError, Repository } from 'typeorm';

import { AuthUser } from '../auth/auth.types';
import { CreateChatRoomDto } from './dto/create-chat-room.dto';
import { ChatMessage } from './entities/chat-message.entity';
import { ChatRoomMember } from './entities/chat-room-member.entity';
import { ChatRoom } from './entities/chat-room.entity';

export interface StoredMessageResult {
  duplicated: boolean;
  message: ChatMessageResponse;
}

@Injectable()
export class ChatService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(ChatRoom)
    private readonly rooms: Repository<ChatRoom>,
    @InjectRepository(ChatRoomMember)
    private readonly members: Repository<ChatRoomMember>,
    @InjectRepository(ChatMessage)
    private readonly messages: Repository<ChatMessage>,
  ) {}

  async createRoom(dto: CreateChatRoomDto, user: AuthUser) {
    const room = await this.dataSource.transaction(async (manager) => {
      const savedRoom = await manager.save(ChatRoom, manager.create(ChatRoom, dto));
      await manager.save(
        ChatRoomMember,
        manager.create(ChatRoomMember, {
          roomId: savedRoom.id,
          userId: user.id,
        }),
      );
      return savedRoom;
    });

    return { ...room, joined: true };
  }

  async listRooms(user: AuthUser) {
    const [rooms, memberships] = await Promise.all([
      this.rooms.find({ order: { createdAt: 'DESC' } }),
      this.members.find({ where: { userId: user.id } }),
    ]);
    const joinedRoomIds = new Set(memberships.map((membership) => membership.roomId));
    return rooms.map((room) => ({ ...room, joined: joinedRoomIds.has(room.id) }));
  }

  async joinRoom(roomId: number, user: AuthUser) {
    const room = await this.ensureRoomExists(roomId);
    const existing = await this.members.findOneBy({ roomId, userId: user.id });
    if (!existing) {
      await this.members
        .createQueryBuilder()
        .insert()
        .values({ roomId, userId: user.id })
        .orIgnore()
        .execute();
    }
    return { ...room, joined: true };
  }

  async leaveRoom(roomId: number, user: AuthUser) {
    await this.members.delete({ roomId, userId: user.id });
    return { roomId };
  }

  async assertMember(roomId: number, userId: number) {
    await this.ensureRoomExists(roomId);
    const member = await this.members.findOneBy({ roomId, userId });
    if (!member) {
      throw new ForbiddenException('Room access denied');
    }
  }

  async listMessages(roomId: number, user: AuthUser, afterMessageId = 0, limit = 50) {
    await this.assertMember(roomId, user.id);
    return this.findMessages(roomId, afterMessageId, limit);
  }

  async syncMessages(roomId: number, user: AuthUser, afterMessageId = 0) {
    await this.assertMember(roomId, user.id);
    return this.findMessages(roomId, afterMessageId, 100);
  }

  async storeMessage(
    roomId: number,
    sender: AuthUser,
    clientMessageId: string,
    content: string,
  ): Promise<StoredMessageResult> {
    await this.assertMember(roomId, sender.id);

    const existing = await this.findBySenderClientId(sender.id, clientMessageId);
    if (existing) {
      return { duplicated: true, message: this.toMessageResponse(existing) };
    }

    try {
      const saved = await this.dataSource.transaction(async (manager) => {
        const message = manager.create(ChatMessage, {
          roomId,
          senderId: sender.id,
          clientMessageId,
          content: content.trim(),
        });
        return manager.save(ChatMessage, message);
      });

      const hydrated = await this.messages.findOneOrFail({
        where: { id: saved.id },
        relations: { sender: true },
      });
      return { duplicated: false, message: this.toMessageResponse(hydrated) };
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        const duplicate = await this.findBySenderClientId(sender.id, clientMessageId);
        if (duplicate) {
          return { duplicated: true, message: this.toMessageResponse(duplicate) };
        }
      }
      throw error;
    }
  }

  private async ensureRoomExists(roomId: number) {
    const room = await this.rooms.findOneBy({ id: roomId });
    if (!room) {
      throw new NotFoundException('Room not found');
    }
    return room;
  }

  private async findMessages(roomId: number, afterMessageId: number, limit: number) {
    const messages = await this.messages.find({
      where: { roomId, id: MoreThan(afterMessageId) },
      relations: { sender: true },
      order: { id: 'ASC' },
      take: Math.min(Math.max(limit, 1), 100),
    });
    return messages.map((message) => this.toMessageResponse(message));
  }

  private findBySenderClientId(senderId: number, clientMessageId: string) {
    return this.messages.findOne({
      where: { senderId, clientMessageId },
      relations: { sender: true },
    });
  }

  private isUniqueViolation(error: unknown) {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }

    const driverError = error.driverError as { code?: unknown };
    return driverError.code === '23505' || String(error.driverError).includes('23505');
  }

  private toMessageResponse(message: ChatMessage): ChatMessageResponse {
    return {
      id: message.id,
      roomId: message.roomId,
      clientMessageId: message.clientMessageId,
      content: message.content,
      sender: {
        id: message.senderId,
        nickname: message.sender.nickname,
      },
      createdAt: message.createdAt.toISOString(),
    };
  }
}
