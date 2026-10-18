import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { User } from './user.entity.js';

@Entity('refresh_tokens')
export class RefreshToken {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: Relation<User>;

  // sha256 do token, em hex. O token em si só existe no cookie do navegador:
  // quem ler o banco não consegue usá-lo.
  @Column({ length: 64, unique: true })
  tokenHash!: string;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  // Preenchido no logout ou quando o token é trocado por um novo.
  @Column({ type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;

  // O token que substituiu este na rotação. Nulo no logout: só um token
  // trocado (e não encerrado) tem a tolerância de reuso.
  @Column({ type: 'uuid', nullable: true })
  replacedByTokenId!: string | null;

  @CreateDateColumn()
  createdAt!: Date;
}
