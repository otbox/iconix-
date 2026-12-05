import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
} from 'typeorm';
import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';
import { Category } from './category.entity.js';

// Subdivisão de uma categoria (ex.: Cabos → Type-C, iPhone). O nome é único
// dentro da categoria, com a mesma regra de grafia da categoria (acento,
// maiúsculas e espaços não contam); quem confere é o SubcategoriesService.
@Entity('subcategories')
@Unique(['categoryId', 'name'])
export class Subcategory {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty({ maxLength: 100 })
  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @ApiProperty({ description: 'Categoria a que a subcategoria pertence.' })
  @Column({ type: 'uuid' })
  categoryId!: string;

  // Só para a chave estrangeira: excluir a categoria leva junto as
  // subcategorias dela (e a categoria só sai quando nenhum produto a usa).
  @ApiHideProperty()
  @ManyToOne(() => Category, (category) => category.subcategories, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'categoryId' })
  category?: Relation<Category>;

  @ApiProperty()
  @CreateDateColumn()
  createdAt!: Date;
}
