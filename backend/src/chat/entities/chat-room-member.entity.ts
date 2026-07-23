import {
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  Column,
} from 'typeorm';

import { User } from '../../auth/user.entity';
import { ChatRoom } from './chat-room.entity';

@Entity('chat_room_members')
@Unique('uq_chat_room_members_room_user', ['roomId', 'userId'])
export class ChatRoomMember {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  roomId!: number;

  @Column()
  userId!: number;

  @CreateDateColumn()
  joinedAt!: Date;

  @ManyToOne(() => ChatRoom, (room) => room.members, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'roomId' })
  room!: ChatRoom;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;
}
