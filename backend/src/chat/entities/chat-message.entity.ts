import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

import { User } from '../../auth/user.entity';
import { ChatRoom } from './chat-room.entity';

@Entity('chat_messages')
@Unique('uq_chat_messages_sender_client_message', ['senderId', 'clientMessageId'])
export class ChatMessage {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  roomId!: number;

  @Column()
  senderId!: number;

  @Column('uuid')
  clientMessageId!: string;

  @Column({ length: 2000 })
  content!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => ChatRoom, (room) => room.messages, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'roomId' })
  room!: ChatRoom;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'senderId' })
  sender!: User;
}
