import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from './auth/auth.module';
import { ChatModule } from './chat/chat.module';
import { ChatMessage } from './chat/entities/chat-message.entity';
import { ChatRoomMember } from './chat/entities/chat-room-member.entity';
import { ChatRoom } from './chat/entities/chat-room.entity';
import { InitialChatSchema1721692800000 } from './migrations/1721692800000-InitialChatSchema';
import { User } from './auth/user.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('POSTGRES_HOST', 'localhost'),
        port: config.get<number>('POSTGRES_PORT', 5432),
        username: config.get('POSTGRES_USER', 'linkup'),
        password: config.get('POSTGRES_PASSWORD', 'linkup'),
        database: config.get('POSTGRES_DB', 'linkup'),
        entities: [User, ChatRoom, ChatRoomMember, ChatMessage],
        migrations: [InitialChatSchema1721692800000],
        synchronize: config.get('TYPEORM_SYNCHRONIZE', 'false') === 'true',
        migrationsRun: config.get('TYPEORM_MIGRATIONS_RUN', 'false') === 'true',
      }),
    }),
    AuthModule,
    ChatModule,
  ],
})
export class AppModule {}
