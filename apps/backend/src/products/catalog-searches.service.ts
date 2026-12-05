import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import {
  normalizeForSearch,
  rankByMostSearched,
  type SearchTermCount,
} from './catalog-search.util.js';
import { CatalogSearch } from './entities/catalog-search.entity.js';
import { Product } from './entities/product.entity.js';

// Janela do ranking "Mais buscados na semana".
export const MOST_SEARCHED_WINDOW_DAYS = 7;

const DAY_IN_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class CatalogSearchesService {
  constructor(
    @InjectRepository(CatalogSearch)
    private readonly searchesRepository: Repository<CatalogSearch>,
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
  ) {}

  async record(rawTerm: string): Promise<void> {
    const term = normalizeForSearch(rawTerm);
    // O DTO já barra o vazio; aqui fica o termo feito só de espaços.
    if (!term) {
      throw new BadRequestException('Informe o termo buscado.');
    }

    await this.searchesRepository.save(
      this.searchesRepository.create({ term }),
    );
  }

  async findMostSearched(limit: number, now = new Date()): Promise<Product[]> {
    const since = new Date(
      now.getTime() - MOST_SEARCHED_WINDOW_DAYS * DAY_IN_MS,
    );
    const [products, termCounts] = await Promise.all([
      // Com as fotos adicionais, como a lista do catálogo.
      this.productsRepository.find({
        where: { isActiveInCatalog: true },
        relations: { extraImages: true },
      }),
      this.countTermsSince(since),
    ]);

    return rankByMostSearched(products, termCounts, limit);
  }

  private async countTermsSince(since: Date): Promise<SearchTermCount[]> {
    const rows = await this.searchesRepository
      .createQueryBuilder('search')
      .select('search.term', 'term')
      .addSelect('COUNT(*)', 'count')
      .where({ searchedAt: MoreThanOrEqual(since) })
      .groupBy('search.term')
      .getRawMany<{ term: string; count: string }>();

    // O COUNT do Postgres volta como texto (bigint).
    return rows.map(({ term, count }) => ({ term, count: Number(count) }));
  }
}
