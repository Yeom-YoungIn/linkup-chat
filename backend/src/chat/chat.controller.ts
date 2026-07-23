import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ChatService } from './chat.service';
import { CreateChatRoomDto } from './dto/create-chat-room.dto';
import { ListMessagesQueryDto } from './dto/list-messages-query.dto';
import { RoomIdParamDto } from './dto/room-id-param.dto';

@Controller('chat-rooms')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post()
  create(@Body() dto: CreateChatRoomDto, @CurrentUser() user: AuthUser) {
    return this.chat.createRoom(dto, user);
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.chat.listRooms(user);
  }

  @Post(':roomId/join')
  join(@Param() params: RoomIdParamDto, @CurrentUser() user: AuthUser) {
    return this.chat.joinRoom(params.roomId, user);
  }

  @Delete(':roomId/leave')
  leave(@Param() params: RoomIdParamDto, @CurrentUser() user: AuthUser) {
    return this.chat.leaveRoom(params.roomId, user);
  }

  @Get(':roomId/messages')
  messages(
    @Param() params: RoomIdParamDto,
    @Query() query: ListMessagesQueryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.chat.listMessages(
      params.roomId,
      user,
      query.afterMessageId ?? 0,
      query.limit,
    );
  }
}
