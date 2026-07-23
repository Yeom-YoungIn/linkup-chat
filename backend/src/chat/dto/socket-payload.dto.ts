import { Transform, Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Length, Min } from 'class-validator';

export class RoomPayloadDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  roomId!: number;
}

export class MessageSendPayloadDto extends RoomPayloadDto {
  @IsUUID()
  clientMessageId!: string;

  @IsString()
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsNotEmpty()
  @Length(1, 2000)
  content!: string;
}

export class MessageSyncPayloadDto extends RoomPayloadDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  afterMessageId?: number | null;
}
