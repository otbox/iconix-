import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StorageService } from '../storage/storage.service.js';
import { Product } from './entities/product.entity.js';
import { ProductsService } from './products.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';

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
  };
  let storageService: { uploadFile: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    repository = {
      create: vi.fn((data) => data),
      save: vi.fn(async (data) => ({ id: 'generated-id', ...data })),
    };
    storageService = {
      uploadFile: vi.fn(async ({ key }) => ({
        key,
        url: `http://localhost:9000/iconix-product-images/${key}`,
      })),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: getRepositoryToken(Product), useValue: repository },
        { provide: StorageService, useValue: storageService },
      ],
    }).compile();

    service = moduleRef.get(ProductsService);
  });

  const dto: CreateProductDto = {
    name: 'Refrigerante 2L',
    barcode: '7891234567890',
    category: 'Bebidas',
    price: 999,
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
      barcode: '7891234567890',
      category: 'Bebidas',
      price: 999,
      imageUrl: expect.stringContaining(
        'http://localhost:9000/iconix-product-images/',
      ),
    });
  });

  it('normaliza a categoria antes de persistir', async () => {
    const file = buildFile();

    const result = await service.create(
      { ...dto, category: '  bebidas  ' as never },
      file,
    );

    expect(result.category).toBe('Bebidas');
  });

  it('cria o produto sem categoria e sem imagem', async () => {
    const result = await service.create(
      { ...dto, category: undefined },
      undefined,
    );

    expect(storageService.uploadFile).not.toHaveBeenCalled();
    expect(repository.save).toHaveBeenCalledOnce();
    expect(result).toMatchObject({
      category: null,
      imageUrl: null,
      imageKey: null,
    });
  });

  it('rejeita uma categoria inválida quando ela for informada', async () => {
    await expect(
      service.create({ ...dto, category: 'Inválida' as never }, undefined),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.save).not.toHaveBeenCalled();
  });
});
