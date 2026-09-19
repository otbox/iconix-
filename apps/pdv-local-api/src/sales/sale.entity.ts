import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity()
export class Sale {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('text')
  items: string;

  @Column('real')
  total: number;

  @Column({ default: false })
  synced: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
