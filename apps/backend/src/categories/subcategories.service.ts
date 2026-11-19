import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from '../products/entities/product.entity.js';
import {
  cleanCategoryName,
  findSimilarCategory,
} from './category-name.util.js';
import { Category } from './entities/category.entity.js';
import { Subcategory } from './entities/subcategory.entity.js';

export const SUBCATEGORY_MISMATCH_MESSAGE =
  'subcategoryId não pertence à categoria do produto.';

@Injectable()
export class SubcategoriesService {
  constructor(
    @InjectRepository(Subcategory)
    private readonly subcategoriesRepository: Repository<Subcategory>,
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
  ) {}

  async create(categoryId: string, rawName: string): Promise<Subcategory> {
    const category = await this.categoriesRepository.findOneBy({
      id: categoryId,
    });
    if (!category) {
      throw new NotFoundException('Categoria não encontrada.');
    }

    const name = cleanCategoryName(rawName);
    await this.ensureNameIsFree(categoryId, name);
    return this.saveUnique(
      this.subcategoriesRepository.create({ name, categoryId }),
    );
  }

  async rename(
    categoryId: string,
    id: string,
    rawName: string,
  ): Promise<Subcategory> {
    const subcategory = await this.findInCategory(categoryId, id);
    const name = cleanCategoryName(rawName);
    await this.ensureNameIsFree(categoryId, name, id);
    subcategory.name = name;
    return this.saveUnique(subcategory);
  }

  private async saveUnique(subcategory: Subcategory): Promise<Subcategory> {
    try {
      return await this.subcategoriesRepository.save(subcategory);
    } catch {
      // Corrida: outra requisição gravou o mesmo nome entre a conferência e
      // o save (o índice único de categoryId + name recusa).
      throw new ConflictException(
        `Já existe uma subcategoria com esse nome nesta categoria: ${subcategory.name}`,
      );
    }
  }

  // PROVISÓRIO (a confirmar com o PO): como na categoria, a exclusão é
  // recusada enquanto algum produto usa a subcategoria, para nenhum produto
  // sair dela sem a pessoa ver.
  async remove(categoryId: string, id: string): Promise<void> {
    const subcategory = await this.findInCategory(categoryId, id);
    const productCount = await this.productsRepository.countBy({
      subcategoryId: id,
    });
    if (productCount > 0) {
      const usage =
        productCount === 1
          ? '1 produto usa essa subcategoria'
          : `${productCount} produtos usam essa subcategoria`;
      throw new ConflictException(
        `Não é possível excluir "${subcategory.name}": ${usage}. Troque a subcategoria deles antes de excluir.`,
      );
    }
    await this.subcategoriesRepository.delete(id);
  }

  /**
   * A subcategoria pelo id, conferindo que ela é da categoria do produto
   * (pelo nome, que é o que o produto guarda). 400 quando não existe ou é de
   * outra categoria.
   */
  async resolveForCategory(
    id: string,
    categoryName: string,
  ): Promise<Subcategory> {
    const subcategory = await this.subcategoriesRepository.findOne({
      where: { id },
      relations: { category: true },
    });
    if (!subcategory || subcategory.category?.name !== categoryName) {
      throw new BadRequestException(SUBCATEGORY_MISMATCH_MESSAGE);
    }
    return subcategory;
  }

  private async findInCategory(
    categoryId: string,
    id: string,
  ): Promise<Subcategory> {
    const subcategory = await this.subcategoriesRepository.findOneBy({
      id,
      categoryId,
    });
    if (!subcategory) {
      throw new NotFoundException('Subcategoria não encontrada.');
    }
    return subcategory;
  }

  // Mesma regra de grafia das categorias ("iPhone" e "iphone" são uma só),
  // valendo só dentro da mesma categoria.
  private async ensureNameIsFree(
    categoryId: string,
    name: string,
    ignoreId?: string,
  ): Promise<void> {
    const siblings = await this.subcategoriesRepository.findBy({ categoryId });
    const existing = findSimilarCategory(
      name,
      siblings.filter((sibling) => sibling.id !== ignoreId),
    );
    if (existing) {
      throw new ConflictException(
        `Já existe uma subcategoria com esse nome nesta categoria: ${existing.name}`,
      );
    }
  }
}
