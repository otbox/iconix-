import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { Subcategory } from './subcategory.entity.js';

@Entity('categories')
export class Category {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty({ maxLength: 100 })
  @Column({ type: 'varchar', length: 100, unique: true })
  name!: string;

  // Ordem de exibição no catálogo (0 = primeira). Null = sem posição: a
  // categoria vem depois das posicionadas, em ordem alfabética.
  @ApiProperty({
    type: 'integer',
    nullable: true,
    minimum: 0,
    description:
      'Ordem de exibição no catálogo; null = depois das posicionadas.',
    example: 0,
  })
  @Column({ type: 'int', nullable: true })
  position!: number | null;

  @ApiProperty()
  @CreateDateColumn()
  createdAt!: Date;

  // O GET /categories devolve em ordem alfabética (ver CategoriesService).
  @ApiProperty({
    type: () => [Subcategory],
    description: 'Subcategorias da categoria, em ordem alfabética.',
  })
  @OneToMany(() => Subcategory, (subcategory) => subcategory.category)
  subcategories?: Relation<Subcategory[]>;
}
