import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Index({ unique: true })
  @Column({ length: 320 })
  email!: string;

  @Column({ length: 100 })
  password!: string;

  @Column({ length: 30 })
  nickname!: string;

  @CreateDateColumn()
  createdAt!: Date;
}
