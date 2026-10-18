import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 100 })
  name!: string;

  // Gravado em minúsculas: o login não diferencia "Sergio@" de "sergio@".
  @Column({ length: 254, unique: true })
  email!: string;

  @Column({ length: 255 })
  passwordHash!: string;

  // Perfil como aparece no topo do ERP ("Administrador").
  @Column({ length: 50 })
  role!: string;

  @CreateDateColumn()
  createdAt!: Date;
}
