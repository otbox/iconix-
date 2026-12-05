import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Product } from './product.entity.js';

// Fotos adicionais do produto (#163). A principal continua em
// Product.imageUrl/imageKey; aqui ficam as outras, na ordem de `position`.
// Apagar o produto apaga as linhas (CASCADE); os arquivos do storage o
// ProductsService apaga antes.
@Entity('product_images')
@Index(['productId', 'position'])
export class ProductImage {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  productId!: string;

  @ManyToOne(() => Product, (product) => product.extraImages, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'productId' })
  product?: Relation<Product>;

  @Column()
  url!: string;

  @Column()
  key!: string;

  // Ordem de exibição depois da principal, a partir de 1.
  @Column({ type: 'int' })
  position!: number;

  @CreateDateColumn()
  createdAt!: Date;
}
