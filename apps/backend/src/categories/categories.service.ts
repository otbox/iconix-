import { ConflictException, Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  cleanCategoryName,
  findSimilarCategory,
} from './category-name.util.js';
import { DEFAULT_CATEGORIES } from './default-categories.constant.js';
import { Category } from './entities/category.entity.js';

@Injectable()
export class CategoriesService implements OnModuleInit {
  constructor(
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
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

  async findAll(): Promise<Category[]> {
    return this.categoriesRepository.find();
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

  /** A categoria existente com grafia equivalente, ou undefined se nenhuma existir. */
  async resolveName(rawName: string): Promise<string | undefined> {
    const categories = await this.categoriesRepository.find();
    return findSimilarCategory(rawName, categories)?.name;
  }
}
