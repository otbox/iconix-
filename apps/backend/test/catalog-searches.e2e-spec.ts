import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { In, Repository } from 'typeorm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { configureApp } from '../src/app.config.js';
import { AppModule } from '../src/app.module.js';
import { CatalogSearch } from '../src/products/entities/catalog-search.entity.js';
import { Product } from '../src/products/entities/product.entity.js';

// Termo sorteado, para as buscas de um teste não somarem com as que já
// estejam no banco de desenvolvimento.
function uniqueTerm(): string {
  return `e2e${Math.random().toString(36).slice(2, 10)}`;
}

describe('Busca do catálogo (e2e)', () => {
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;
  let productsRepository: Repository<Product>;
  let searchesRepository: Repository<CatalogSearch>;
  const createdProductIds: string[] = [];
  const createdTerms: string[] = [];

  beforeAll(async () => {
    moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    productsRepository = moduleFixture.get(getRepositoryToken(Product));
    searchesRepository = moduleFixture.get(getRepositoryToken(CatalogSearch));
  });

  afterEach(async () => {
    if (createdProductIds.length > 0) {
      await productsRepository.delete(createdProductIds);
      createdProductIds.length = 0;
    }
    if (createdTerms.length > 0) {
      await searchesRepository.delete({ term: In(createdTerms) });
      createdTerms.length = 0;
    }
  });

  afterAll(async () => {
    await app.close();
  });

  async function createProduct(name: string, isActiveInCatalog = true) {
    const product = await productsRepository.save(
      productsRepository.create({
        name,
        category: 'Alimentos',
        basePrice: 1000,
        description: null,
        imageUrl: 'http://localhost:9000/iconix-product-images/fake.png',
        imageKey: 'products/fake.png',
        isActiveInCatalog,
      }),
    );
    createdProductIds.push(product.id);
    return product;
  }

  function postSearch(term: unknown) {
    return request(app.getHttpServer())
      .post('/api/v1/catalog/searches')
      .send({ term });
  }

  async function searchTimes(term: string, times: number) {
    createdTerms.push(term);
    for (let i = 0; i < times; i++) {
      await postSearch(term).expect(204);
    }
  }

  async function getMostSearchedIds(limit = 10): Promise<string[]> {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/catalog/products/most-searched?limit=${limit}`)
      .expect(200);
    return response.body.map((product: { id: string }) => product.id);
  }

  describe('POST /api/v1/catalog/searches', () => {
    it('grava o termo normalizado, sem login (204)', async () => {
      const term = uniqueTerm();
      createdTerms.push(term);

      await postSearch(`  ${term.toUpperCase()}  `).expect(204);

      const saved = await searchesRepository.findBy({ term });
      expect(saved).toHaveLength(1);
      expect(saved[0].searchedAt).toBeInstanceOf(Date);
    });

    it.each([
      ['vazio', ''],
      ['só de espaços', '   '],
      ['com mais de 100 caracteres', 'a'.repeat(101)],
    ])('recusa termo %s sem gravar nada (400)', async (_, term) => {
      const before = await searchesRepository.count();

      await postSearch(term).expect(400);

      expect(await searchesRepository.count()).toBe(before);
    });
  });

  describe('GET /api/v1/catalog/products/most-searched', () => {
    it('ordena do mais para o menos buscado (200)', async () => {
      const lanternTerm = uniqueTerm();
      const compassTerm = uniqueTerm();
      const lantern = await createProduct(`Lanterna ${lanternTerm}`);
      const compass = await createProduct(`Bússola ${compassTerm}`);
      await searchTimes(lanternTerm, 1);
      await searchTimes(compassTerm, 3);

      const ids = await getMostSearchedIds();

      expect(ids).toContain(lantern.id);
      expect(ids.indexOf(compass.id)).toBeLessThan(ids.indexOf(lantern.id));
    });

    it('devolve o formato do catálogo, sem campos internos (200)', async () => {
      const term = uniqueTerm();
      const product = await createProduct(`Garrafa ${term}`);
      await searchTimes(term, 2);

      const response = await request(app.getHttpServer())
        .get('/api/v1/catalog/products/most-searched?limit=10')
        .expect(200);

      const returned = response.body.find(
        (item: { id: string }) => item.id === product.id,
      );
      expect(returned).toMatchObject({ id: product.id, pixPrice: 1000 });
      expect(returned).not.toHaveProperty('costPrice');
      expect(returned).not.toHaveProperty('isActiveInCatalog');
    });

    it('respeita o limit e completa com outros ativos (200)', async () => {
      await createProduct(`Produto ${uniqueTerm()}`);
      await createProduct(`Produto ${uniqueTerm()}`);

      expect(await getMostSearchedIds(2)).toHaveLength(2);
    });

    it('não devolve produto inativo no catálogo, mesmo muito buscado (200)', async () => {
      const term = uniqueTerm();
      const inactive = await createProduct(`Inativo ${term}`, false);
      await searchTimes(term, 5);

      expect(await getMostSearchedIds()).not.toContain(inactive.id);
    });

    it('ignora as buscas de mais de 7 dias atrás (200)', async () => {
      const oldTerm = uniqueTerm();
      const recentTerm = uniqueTerm();
      // O "Antigo" é o cadastro mais novo: sem a janela de 7 dias ele ficaria
      // na frente, pelas 5 buscas ou pelo desempate.
      const recent = await createProduct(`Recente ${recentTerm}`);
      const old = await createProduct(`Antigo ${oldTerm}`);
      createdTerms.push(oldTerm);
      const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
      for (let i = 0; i < 5; i++) {
        await searchesRepository.insert({
          term: oldTerm,
          searchedAt: eightDaysAgo,
        });
      }
      await searchTimes(recentTerm, 1);

      const ids = await getMostSearchedIds();

      expect(ids.indexOf(recent.id)).toBeGreaterThanOrEqual(0);
      const oldIndex = ids.indexOf(old.id);
      if (oldIndex !== -1) {
        expect(ids.indexOf(recent.id)).toBeLessThan(oldIndex);
      }
    });

    it.each(['0', '11', 'abc'])('recusa limit=%s (400)', async (limit) => {
      await request(app.getHttpServer())
        .get(`/api/v1/catalog/products/most-searched?limit=${limit}`)
        .expect(400);
    });
  });
});
