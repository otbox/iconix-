import {
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from '../products/entities/product.entity.js';
import {
  cleanCategoryName,
  findSimilarCategory,
} from './category-name.util.js';
import { DEFAULT_CATEGORIES } from './default-categories.constant.js';
import { Category } from './entities/category.entity.js';

function compareCategories(first: Category, second: Category): number {
  const firstPosition = first.position ?? Number.POSITIVE_INFINITY;
  const secondPosition = second.position ?? Number.POSITIVE_INFINITY;
  if (firstPosition !== secondPosition) {
    return firstPosition < secondPosition ? -1 : 1;
  }
  return first.name.localeCompare(second.name, 'pt-BR');
}

@Injectable()
export class CategoriesService implements OnModuleInit {
  constructor(
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
  ) {}

  // Produtos cadastrados antes desta tabela existir continuam com uma
  // categoria válida: a seed só roda se a tabela estiver vazia.
  async onModuleInit(): Promise<void> {
    const count = await this.categoriesRepository.count();
    if (count > 0) return;

    await this.categoriesRepository.save(
      DEFAULT_CATEGORIES.map((name) =>
        this.categoriesRepository.create({ name }),
      ),
    );
  }

  // PROVISÓRIO (a confirmar com o PO): ordem manual. Primeiro as categorias
  // com posição (menor primeiro), depois as sem posição em ordem alfabética.
  // A ordenação fica aqui, e não no ORDER BY, para o alfabético seguir o
  // português ("Áudio" antes de "Bebidas") qualquer que seja a collation do banco.
  // Cada categoria vem com as subcategorias, em ordem alfabética.
  async findAll(): Promise<Category[]> {
    const categories = await this.categoriesRepository.find({
      relations: { subcategories: true },
    });
    return [...categories].sort(compareCategories).map((category) => ({
      ...category,
      subcategories: [...(category.subcategories ?? [])].sort((a, b) =>
        a.name.localeCompare(b.name, 'pt-BR'),
      ),
    }));
  }

  async updatePosition(id: string, position: number | null): Promise<Category> {
    const category = await this.categoriesRepository.findOneBy({ id });
    if (!category) {
      throw new NotFoundException('Categoria não encontrada.');
    }

    category.position = position;
    return this.categoriesRepository.save(category);
  }

  async create(rawName: string): Promise<Category> {
    const name = cleanCategoryName(rawName);
    const categories = await this.categoriesRepository.find();

    const existing = findSimilarCategory(name, categories);
    if (existing) {
      throw new ConflictException(
        `Já existe uma categoria com esse nome: ${existing.name}`,
      );
    }

    try {
      return await this.categoriesRepository.save(
        this.categoriesRepository.create({ name }),
      );
    } catch {
      // Corrida: outra requisição criou o mesmo nome entre o find e o save.
      throw new ConflictException(
        `Já existe uma categoria com esse nome: ${name}`,
      );
    }
  }

  // O produto guarda o nome da categoria, sem chave estrangeira: excluir uma
  // categoria em uso deixaria esses produtos com uma categoria que não passa
  // mais na validação. Por isso a exclusão é recusada enquanto houver produto.
  async remove(id: string): Promise<void> {
    const category = await this.categoriesRepository.findOneBy({ id });
    if (!category) {
      throw new NotFoundException('Categoria não encontrada.');
    }

    const productCount = await this.productsRepository.countBy({
      category: category.name,
    });
    if (productCount > 0) {
      const usage =
        productCount === 1
          ? '1 produto usa essa categoria'
          : `${productCount} produtos usam essa categoria`;
      throw new ConflictException(
        `Não é possível excluir "${category.name}": ${usage}. Troque a categoria deles antes de excluir.`,
      );
    }

    await this.categoriesRepository.delete(id);
  }

  /** A categoria existente com grafia equivalente, ou undefined se nenhuma existir. */
  async resolveName(rawName: string): Promise<string | undefined> {
    const categories = await this.categoriesRepository.find();
    return findSimilarCategory(rawName, categories)?.name;
  }
}
