import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialChatSchema1721692800000 implements MigrationInterface {
  name = 'InitialChatSchema1721692800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" SERIAL PRIMARY KEY,
        "email" varchar(320) NOT NULL UNIQUE,
        "password" varchar(100) NOT NULL,
        "nickname" varchar(30) NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "chat_rooms" (
        "id" SERIAL PRIMARY KEY,
        "name" varchar(30) NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "chat_room_members" (
        "id" SERIAL PRIMARY KEY,
        "roomId" integer NOT NULL,
        "userId" integer NOT NULL,
        "joinedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "uq_chat_room_members_room_user" UNIQUE ("roomId", "userId"),
        CONSTRAINT "fk_chat_room_members_room" FOREIGN KEY ("roomId")
          REFERENCES "chat_rooms"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_chat_room_members_user" FOREIGN KEY ("userId")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "chat_messages" (
        "id" SERIAL PRIMARY KEY,
        "roomId" integer NOT NULL,
        "senderId" integer NOT NULL,
        "clientMessageId" uuid NOT NULL,
        "content" varchar(2000) NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "uq_chat_messages_sender_client_message"
          UNIQUE ("senderId", "clientMessageId"),
        CONSTRAINT "fk_chat_messages_room" FOREIGN KEY ("roomId")
          REFERENCES "chat_rooms"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_chat_messages_sender" FOREIGN KEY ("senderId")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "idx_chat_messages_room_id_id" ON "chat_messages" ("roomId", "id")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "chat_messages"');
    await queryRunner.query('DROP TABLE IF EXISTS "chat_room_members"');
    await queryRunner.query('DROP TABLE IF EXISTS "chat_rooms"');
    await queryRunner.query('DROP TABLE IF EXISTS "users"');
  }
}
