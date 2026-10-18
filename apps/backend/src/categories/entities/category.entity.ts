import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

@Entity('categories')
export class Category {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty({ maxLength: 100 })
  @Column({ type: 'varchar', length: 100, unique: true })
  name!: string;

  @ApiProperty()
  @CreateDateColumn()
  createdAt!: Date;
}
