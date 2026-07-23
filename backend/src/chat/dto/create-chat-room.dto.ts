import { IsString, Length } from 'class-validator';

export class CreateChatRoomDto {
  @IsString()
  @Length(2, 30)
  name!: string;
}
