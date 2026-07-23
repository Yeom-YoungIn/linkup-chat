import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';

import { ChatMessage } from './chat-message.entity';
import { ChatRoomMember } from './chat-room-member.entity';

@Entity('chat_rooms')
export class ChatRoom {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ length: 30 })
  name!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @OneToMany(() => ChatRoomMember, (member) => member.room)
  members!: ChatRoomMember[];

  @OneToMany(() => ChatMessage, (message) => message.room)
  messages!: ChatMessage[];
}
