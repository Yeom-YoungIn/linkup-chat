import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class RoomIdParamDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  roomId!: number;
}
