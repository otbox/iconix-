import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CategoriesService } from '../categories/categories.service.js';
import { StorageService } from '../storage/storage.service.js';
import { Product } from './entities/product.entity.js';
import { ProductsService } from './products.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';

function buildFile(
  overrides: Partial<Express.Multer.File> = {},
): Express.Multer.File {
  return {
    fieldname: 'image',
    originalname: 'photo.jpg',
    encoding: '7bit',
    mimetype: 'image/jpeg',
    size: 1024,
    buffer: Buffer.from('fake-image'),
    stream: undefined as never,
    destination: '',
    filename: '',
    path: '',
    ...overrides,
  };
}

describe('ProductsService', () => {
  let service: ProductsService;
  let repository: {
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
    findOneBy: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let storageService: {
    uploadFile: ReturnType<typeof vi.fn>;
    deleteFile: ReturnType<typeof vi.fn>;
  };
  let categoriesService: {
    resolveName: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    repository = {
      create: vi.fn((data) => data),
      save: vi.fn(async (data) => ({ id: 'generated-id', ...data })),
      find: vi.fn(async () => []),
      findOneBy: vi.fn(async () => null),
      delete: vi.fn(async () => ({ affected: 1 })),
    };
    storageService = {
      uploadFile: vi.fn(async ({ key }) => ({
        key,
        url: `http://localhost:9000/iconix-product-images/${key}`,
      })),
      deleteFile: vi.fn(async () => undefined),
    };
    categoriesService = {
      resolveName: vi.fn(async (name: string) =>
        name.trim().toLowerCase() === 'bebidas' ? 'Bebidas' : undefined,
      ),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: getRepositoryToken(Product), useValue: repository },
        { provide: StorageService, useValue: storageService },
        { provide: CategoriesService, useValue: categoriesService },
      ],
    }).compile();

    service = moduleRef.get(ProductsService);
  });

  const dto: CreateProductDto = {
    name: 'Refrigerante 2L',
    category: 'Bebidas',
    cashPrice: 999,
    cardPrice: 1090,
    description: 'Refrigerante de cola',
  };

  it('cria o produto com a imagem enviada pro storage', async () => {
    const file = buildFile();

    const result = await service.create(dto, file);

    expect(storageService.uploadFile).toHaveBeenCalledOnce();
    expect(repository.save).toHaveBeenCalledOnce();
    expect(result).toMatchObject({
      id: 'generated-id',
      name: 'Refrigerante 2L',
      category: 'Bebidas',
      cashPrice: 999,
      cardPrice: 1090,
      costPrice: 0,
      imageUrl: expect.stringContaining(
        'http://localhost:9000/iconix-product-images/',
      ),
    });
  });

  it('usa o costPrice enviado quando informado', async () => {
    const file = buildFile();

    const result = await service.create({ ...dto, costPrice: 500 }, file);

    expect(result.costPrice).toBe(500);
  });

  it('normaliza a categoria antes de persistir', async () => {
    const file = buildFile();

    const result = await service.create(
      { ...dto, category: '  bebidas  ' as never },
      file,
    );

    expect(result.category).toBe('Bebidas');
  });

  it('rejeita quando a imagem não foi enviada', async () => {
    await expect(service.create(dto, undefined)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(storageService.uploadFile).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
  });

  describe('findAll', () => {
    it('retorna os produtos cadastrados', async () => {
      const products = [{ id: '1', name: 'Refrigerante 2L' }];
      repository.find.mockResolvedValueOnce(products);

      const result = await service.findAll();

      expect(repository.find).toHaveBeenCalledOnce();
      expect(result).toBe(products);
    });

    it('retorna lista vazia quando não há produtos', async () => {
      const result = await service.findAll();

      expect(result).toEqual([]);
    });
  });

  describe('findAllActiveInCatalog', () => {
    it('busca apenas os produtos ativos no catálogo', async () => {
      const products = [{ id: '1', isActiveInCatalog: true }];
      repository.find.mockResolvedValueOnce(products);

      const result = await service.findAllActiveInCatalog();

      expect(repository.find).toHaveBeenCalledWith({
        where: { isActiveInCatalog: true },
      });
      expect(result).toBe(products);
    });
  });

  describe('remove', () => {
    const existingProduct = {
      id: 'existing-id',
      imageKey: 'products/existing-id.jpg',
    };

    it('remove o produto e a imagem associada no storage', async () => {
      repository.findOneBy.mockResolvedValueOnce(existingProduct);

      await service.remove('existing-id');

      expect(repository.delete).toHaveBeenCalledWith('existing-id');
      expect(storageService.deleteFile).toHaveBeenCalledWith(
        'products/existing-id.jpg',
      );
    });

    it('rejeita quando o produto não existe', async () => {
      await expect(service.remove('missing-id')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.delete).not.toHaveBeenCalled();
      expect(storageService.deleteFile).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    function buildExistingProduct(): Product {
      return {
        id: 'existing-id',
        name: 'Refrigerante 2L',
        category: 'Bebidas',
        cashPrice: 999,
        cardPrice: 1090,
        costPrice: 400,
        stockQuantity: 5,
        description: 'Refrigerante de cola',
        imageUrl: 'http://localhost:9000/iconix-product-images/old.jpg',
        imageKey: 'products/old.jpg',
        isActiveInCatalog: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }

    it('atualiza apenas os campos enviados', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());
      const partialDto: UpdateProductDto = { name: 'Refrigerante 2L Zero' };

      const result = await service.update('existing-id', partialDto, undefined);

      expect(result).toMatchObject({
        id: 'existing-id',
        name: 'Refrigerante 2L Zero',
        category: 'Bebidas',
        cashPrice: 999,
        cardPrice: 1090,
        costPrice: 400,
        stockQuantity: 5,
        description: 'Refrigerante de cola',
        imageKey: 'products/old.jpg',
      });
      expect(storageService.uploadFile).not.toHaveBeenCalled();
      expect(storageService.deleteFile).not.toHaveBeenCalled();
    });

    it('atualiza costPrice quando enviado', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      const result = await service.update(
        'existing-id',
        { costPrice: 600 },
        undefined,
      );

      expect(result.costPrice).toBe(600);
    });

    it('atualiza stockQuantity quando enviado', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      const result = await service.update(
        'existing-id',
        { stockQuantity: 0 },
        undefined,
      );

      expect(result.stockQuantity).toBe(0);
    });

    it('normaliza a categoria enviada antes de persistir', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      const result = await service.update(
        'existing-id',
        { category: '  bebidas  ' as never },
        undefined,
      );

      expect(result.category).toBe('Bebidas');
    });

    it('rejeita categoria inválida', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      await expect(
        service.update(
          'existing-id',
          { category: 'Categoria Inexistente' as never },
          undefined,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('substitui a imagem e remove a antiga do storage quando uma nova é enviada', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());
      const file = buildFile();

      const result = await service.update('existing-id', {}, file);

      expect(storageService.uploadFile).toHaveBeenCalledOnce();
      expect(storageService.deleteFile).toHaveBeenCalledWith(
        'products/old.jpg',
      );
      expect(result.imageKey).not.toBe('products/old.jpg');
      expect(result.imageUrl).toEqual(expect.stringContaining('http'));
    });

    it('rejeita quando o produto não existe', async () => {
      await expect(
        service.update('missing-id', { name: 'Novo nome' }, undefined),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('atualiza isActiveInCatalog quando enviado', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      const result = await service.update(
        'existing-id',
        { isActiveInCatalog: false },
        undefined,
      );

      expect(result.isActiveInCatalog).toBe(false);
    });

    it('mantém isActiveInCatalog quando não enviado', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      const result = await service.update(
        'existing-id',
        { name: 'Refrigerante 2L Zero' },
        undefined,
      );

      expect(result.isActiveInCatalog).toBe(true);
    });
  });
});
