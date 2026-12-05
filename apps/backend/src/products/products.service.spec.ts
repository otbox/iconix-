import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CategoriesService } from '../categories/categories.service.js';
import { SubcategoriesService } from '../categories/subcategories.service.js';
import { StorageService } from '../storage/storage.service.js';
import { ProductImage } from './entities/product-image.entity.js';
import { SuppliersService } from '../suppliers/suppliers.service.js';
import { Product } from './entities/product.entity.js';
import { encodeProductCode } from './product-code.util.js';
import { ProductsService } from './products.service.js';
import {
  PROMOTION_FIXED_MESSAGE,
  PROMOTION_PERIOD_MESSAGE,
} from './promotion.util.js';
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

// Subcategorias que o mock do SubcategoriesService conhece, pelo id.
const SUBCATEGORIES: Record<string, { name: string; category: string }> = {
  'sub-refri': { name: 'Refrigerantes', category: 'Bebidas' },
  'sub-graos': { name: 'Grãos', category: 'Alimentos' },
};

// Produto já gravado, como o findOneBy o devolve na edição.
function buildExistingProduct(): Product {
  return {
    id: 'existing-id',
    name: 'Refrigerante 2L',
    category: 'Bebidas',
    subcategoryId: null,
    subcategory: null,
    brand: 'Cola Sul',
    variant: 'Garrafa PET',
    collection: 'Linha Verão',
    highlights: ['Sem açúcar'],
    basePrice: 1090,
    pixDiscountPercent: 0,
    costPrice: 400,
    stockQuantity: 5,
    minStock: 0,
    idealStock: 0,
    location: null,
    sublocation: null,
    description: 'Refrigerante de cola',
    supplierId: null,
    codeNumber: 7,
    code: encodeProductCode(7),
    barcode: '7891033481026',
    imageUrl: 'http://localhost:9000/iconix-product-images/old.jpg',
    imageKey: 'products/old.jpg',
    isActiveInCatalog: true,
    isFeatured: false,
    promotionType: null,
    promotionValue: null,
    promotionStartsOn: null,
    promotionEndsOn: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

const SUPPLIER = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Distrib. Elétrica',
  phone: null,
};
const MISSING_SUPPLIER_ID = '33333333-3333-4333-8333-333333333333';

describe('ProductsService', () => {
  let service: ProductsService;
  let repository: {
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
    findOneBy: ReturnType<typeof vi.fn>;
    findOneByOrFail: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    createQueryBuilder: ReturnType<typeof vi.fn>;
    manager: { transaction: ReturnType<typeof vi.fn> };
  };
  let movements: Array<Record<string, unknown>>;
  // O que o banco guardou: o save numera a linha (codeNumber) e o
  // findOneByOrFail a devolve sem o codeNumber, que tem select: false.
  let rows: Map<string, Record<string, unknown>>;
  let productsWithoutCode: { id: string; codeNumber: number }[];
  let storageService: {
    uploadFile: ReturnType<typeof vi.fn>;
    deleteFile: ReturnType<typeof vi.fn>;
  };
  let categoriesService: {
    resolveName: ReturnType<typeof vi.fn>;
  };
  let subcategoriesService: {
    resolveForCategory: ReturnType<typeof vi.fn>;
  };
  // Fotos adicionais gravadas, como no banco (product_images).
  let images: Array<{
    id: string;
    productId: string;
    url: string;
    key: string;
    position: number;
  }>;
  let imagesRepository: Record<string, ReturnType<typeof vi.fn>>;
  let suppliersService: {
    findForLink: ReturnType<typeof vi.fn>;
    findByIds: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    rows = new Map();
    movements = [];
    productsWithoutCode = [];
    // Transação do cadastro com estoque inicial: grava no mesmo "banco".
    const transactionManager = {
      save: vi.fn(async (_entity, data) => {
        const row = { id: 'generated-id', codeNumber: rows.size + 1, ...data };
        rows.set(row.id, row);
        return row;
      }),
      update: vi.fn(async (_entity, { id }, changes) => {
        Object.assign(rows.get(id) ?? {}, changes);
      }),
      insert: vi.fn(async (_entity, values) => {
        movements.push(values);
      }),
    };
    repository = {
      manager: {
        transaction: vi.fn(async (work) => work(transactionManager)),
      },
      create: vi.fn((data) => data),
      save: vi.fn(async (data) => {
        const row = { id: 'generated-id', codeNumber: rows.size + 1, ...data };
        rows.set(row.id, row);
        return row;
      }),
      find: vi.fn(async () => []),
      findOneBy: vi.fn(async () => null),
      findOneByOrFail: vi.fn(async ({ id }: { id: string }) => {
        const { codeNumber: _codeNumber, ...row } = rows.get(id) ?? {};
        return row;
      }),
      update: vi.fn(async (id: string, changes: object) => {
        Object.assign(rows.get(id) ?? {}, changes);
        return { affected: 1 };
      }),
      delete: vi.fn(async () => ({ affected: 1 })),
      createQueryBuilder: vi.fn(() => {
        const builder = {
          select: vi.fn(() => builder),
          addSelect: vi.fn(() => builder),
          where: vi.fn(() => builder),
          getMany: vi.fn(async () => productsWithoutCode),
        };
        return builder;
      }),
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
    subcategoriesService = {
      resolveForCategory: vi.fn(async (id: string, categoryName: string) => {
        const subcategory = SUBCATEGORIES[id];
        if (!subcategory || subcategory.category !== categoryName) {
          throw new BadRequestException(
            'subcategoryId não pertence à categoria do produto.',
          );
        }
        return {
          id,
          name: subcategory.name,
          categoryId: `cat-${categoryName}`,
        };
      }),
    };

    images = [];
    imagesRepository = {
      find: vi.fn(async ({ where }: { where: { productId: string } }) =>
        images
          .filter((image) => image.productId === where.productId)
          .sort((a, b) => a.position - b.position),
      ),
      findBy: vi.fn(async ({ productId }: { productId: string }) =>
        images.filter((image) => image.productId === productId),
      ),
      findOneBy: vi.fn(
        async ({ id, productId }: { id: string; productId: string }) =>
          images.find(
            (image) => image.id === id && image.productId === productId,
          ) ?? null,
      ),
      create: vi.fn((data) => data),
      save: vi.fn(async (data) => {
        const row = { id: `image-${images.length + 1}`, ...data };
        images.push(row);
        return row;
      }),
      delete: vi.fn(async (id: string) => {
        images = images.filter((image) => image.id !== id);
        return { affected: 1 };
      }),
    };
    // Um fornecedor só, o SUPPLIER; outro id é recusado como no service real.
    suppliersService = {
      findForLink: vi.fn(async (id: string) => {
        if (id !== SUPPLIER.id) {
          throw new BadRequestException('supplierId inválido.');
        }
        return SUPPLIER;
      }),
      findByIds: vi.fn(
        async (ids: string[]) =>
          new Map(ids.includes(SUPPLIER.id) ? [[SUPPLIER.id, SUPPLIER]] : []),
      ),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: getRepositoryToken(Product), useValue: repository },
        {
          provide: getRepositoryToken(ProductImage),
          useValue: imagesRepository,
        },
        { provide: StorageService, useValue: storageService },
        { provide: CategoriesService, useValue: categoriesService },
        { provide: SubcategoriesService, useValue: subcategoriesService },
        { provide: SuppliersService, useValue: suppliersService },
      ],
    }).compile();

    service = moduleRef.get(ProductsService);
  });

  const dto: CreateProductDto = {
    name: 'Refrigerante 2L',
    category: 'Bebidas',
    basePrice: 1090,
    description: 'Refrigerante de cola',
  };

  it('sem quantidade inicial, o produto nasce com 0 e sem movimentação', async () => {
    await service.create(dto, buildFile());
    await service.create({ ...dto, stockQuantity: 0 }, buildFile());

    expect(rows.get('generated-id')?.stockQuantity).toBe(0);
    expect(movements).toEqual([]);
    expect(repository.manager.transaction).not.toHaveBeenCalled();
  });

  it('grava o estoque mínimo informado no cadastro, e null (padrão da loja) quando não vem', async () => {
    await service.create({ ...dto, minStock: 5 }, buildFile());
    expect(rows.get('generated-id')?.minStock).toBe(5);

    rows.clear();
    await service.create({ ...dto, minStock: 0 }, buildFile());
    expect(rows.get('generated-id')?.minStock).toBe(0);

    rows.clear();
    await service.create(dto, buildFile());
    expect(rows.get('generated-id')?.minStock).toBeNull();
  });

  it('com quantidade inicial, grava o saldo e a movimentação initial juntos', async () => {
    const result = await service.create(
      { ...dto, costPrice: 600, stockQuantity: 12 },
      buildFile(),
    );

    expect(result.stockQuantity).toBe(12);
    expect(result.code).toBeTruthy();
    expect(repository.manager.transaction).toHaveBeenCalledOnce();
    expect(movements).toEqual([
      expect.objectContaining({
        productId: 'generated-id',
        type: 'initial',
        quantity: 12,
        previousStock: 0,
        resultingStock: 12,
        unitCost: 600,
      }),
    ]);
  });

  it('grava o desconto do Pix informado, e 0 quando não vem', async () => {
    await service.create({ ...dto, pixDiscountPercent: 5 }, buildFile());
    expect(rows.get('generated-id')?.pixDiscountPercent).toBe(5);

    rows.clear();
    await service.create(dto, buildFile());
    expect(rows.get('generated-id')?.pixDiscountPercent).toBe(0);
  });

  it('rejeita desconto que zera o preço Pix, antes de subir a imagem', async () => {
    await expect(
      service.create(
        { ...dto, basePrice: 1, pixDiscountPercent: 99.99 },
        buildFile(),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(storageService.uploadFile).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('cria o produto com a imagem enviada pro storage', async () => {
    const file = buildFile();

    const result = await service.create(dto, file);

    expect(storageService.uploadFile).toHaveBeenCalledOnce();
    expect(repository.save).toHaveBeenCalledOnce();
    expect(result).toMatchObject({
      id: 'generated-id',
      name: 'Refrigerante 2L',
      category: 'Bebidas',
      basePrice: 1090,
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

  it('gera o code a partir da sequência e não devolve o codeNumber', async () => {
    const result = await service.create(dto, buildFile());

    expect(repository.update).toHaveBeenCalledWith('generated-id', {
      code: encodeProductCode(1),
    });
    expect(result.code).toBe(encodeProductCode(1));
    expect(result).not.toHaveProperty('codeNumber');
  });

  it('grava o código de barras enviado, ou null sem ele', async () => {
    const withBarcode = await service.create(
      { ...dto, barcode: '7891033481026' },
      buildFile(),
    );
    expect(withBarcode.barcode).toBe('7891033481026');

    rows.clear();
    const withoutBarcode = await service.create(dto, buildFile());
    expect(withoutBarcode.barcode).toBeNull();
  });

  it('grava a marca e o detalhe enviados, ou null sem eles', async () => {
    const withBrand = await service.create(
      { ...dto, brand: 'Cola Sul', variant: 'Garrafa PET' },
      buildFile(),
    );
    expect(withBrand).toMatchObject({
      brand: 'Cola Sul',
      variant: 'Garrafa PET',
    });

    rows.clear();
    const withoutBrand = await service.create(dto, buildFile());
    expect(withoutBrand.brand).toBeNull();
    expect(withoutBrand.variant).toBeNull();
  });

  it('grava a coleção e as características, ou null e [] sem elas', async () => {
    const withCollection = await service.create(
      {
        ...dto,
        collection: 'Linha Verão',
        highlights: ['Sem açúcar', 'Garrafa retornável'],
      },
      buildFile(),
    );
    expect(withCollection).toMatchObject({
      collection: 'Linha Verão',
      highlights: ['Sem açúcar', 'Garrafa retornável'],
    });

    rows.clear();
    const without = await service.create(dto, buildFile());
    expect(without.collection).toBeNull();
    expect(without.highlights).toEqual([]);
  });

  it('recusa um código de barras de outro produto antes de subir a foto', async () => {
    repository.findOneBy.mockResolvedValueOnce({ id: 'other-id' });

    await expect(
      service.create({ ...dto, barcode: '7891033481026' }, buildFile()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(storageService.uploadFile).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('trata a violação de UNIQUE de uma corrida como código de barras repetido', async () => {
    repository.save.mockRejectedValueOnce(
      new QueryFailedError(
        'INSERT',
        [],
        Object.assign(new Error('duplicate key'), { code: '23505' }),
      ),
    );

    await expect(
      service.create({ ...dto, barcode: '7891033481026' }, buildFile()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejeita quando a imagem não foi enviada', async () => {
    await expect(service.create(dto, undefined)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(storageService.uploadFile).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('grava o destaque na vitrine enviado, e false quando não vem', async () => {
    const featured = await service.create(
      { ...dto, isFeatured: true },
      buildFile(),
    );
    expect(featured.isFeatured).toBe(true);

    rows.clear();
    const notFeatured = await service.create(dto, buildFile());
    expect(notFeatured.isFeatured).toBe(false);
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
        relations: { extraImages: true },
      });
      expect(result).toBe(products);
    });
  });

  describe('fotos adicionais', () => {
    const product = {
      id: 'existing-id',
      imageUrl: 'http://localhost:9000/iconix-product-images/main.jpg',
      imageKey: 'products/main.jpg',
    };

    function addExtra(position: number) {
      images.push({
        id: `extra-${position}`,
        productId: 'existing-id',
        url: `http://localhost:9000/iconix-product-images/extra-${position}.jpg`,
        key: `products/extra-${position}.jpg`,
        position,
      });
    }

    it('acrescenta a foto depois das que o produto já tem', async () => {
      repository.findOneBy.mockResolvedValueOnce({ ...product });
      addExtra(1);

      const result = await service.addImage('existing-id', buildFile());

      expect(storageService.uploadFile).toHaveBeenCalledOnce();
      expect(result.extraImages?.map((image) => image.position)).toEqual([
        1, 2,
      ]);
      expect(images.at(-1)).toMatchObject({
        productId: 'existing-id',
        key: expect.stringMatching(/^products\/.+\.jpg$/),
      });
    });

    it('aceita até a quinta foto, contando a principal', async () => {
      repository.findOneBy.mockResolvedValueOnce({ ...product });
      [1, 2, 3].forEach(addExtra);

      const result = await service.addImage('existing-id', buildFile());

      expect(result.extraImages).toHaveLength(4);
    });

    it('recusa a sexta foto antes de subir o arquivo', async () => {
      repository.findOneBy.mockResolvedValueOnce({ ...product });
      [1, 2, 3, 4].forEach(addExtra);

      await expect(
        service.addImage('existing-id', buildFile()),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(storageService.uploadFile).not.toHaveBeenCalled();
    });

    it('recusa sem arquivo e com produto que não existe', async () => {
      await expect(
        service.addImage('existing-id', undefined),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        service.addImage('missing-id', buildFile()),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('remove a foto e o arquivo dela no storage', async () => {
      addExtra(1);

      await service.removeImage('existing-id', 'extra-1');

      expect(images).toEqual([]);
      expect(storageService.deleteFile).toHaveBeenCalledWith(
        'products/extra-1.jpg',
      );
    });

    it('não remove foto de outro produto', async () => {
      addExtra(1);

      await expect(
        service.removeImage('other-id', 'extra-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(images).toHaveLength(1);
      expect(storageService.deleteFile).not.toHaveBeenCalled();
    });

    it('excluir o produto apaga as fotos adicionais do storage', async () => {
      repository.findOneBy.mockResolvedValueOnce({ ...product });
      addExtra(1);
      addExtra(2);

      await service.remove('existing-id');

      expect(storageService.deleteFile.mock.calls).toEqual([
        ['products/main.jpg'],
        ['products/extra-1.jpg'],
        ['products/extra-2.jpg'],
      ]);
    });

    it('se gravar a foto falhar, apaga o arquivo novo do storage', async () => {
      repository.findOneBy.mockResolvedValueOnce({ ...product });
      imagesRepository.save.mockRejectedValueOnce(new Error('banco fora'));

      await expect(
        service.addImage('existing-id', buildFile()),
      ).rejects.toThrow('banco fora');

      const [{ key: newKey }] = storageService.uploadFile.mock.calls[0];
      expect(storageService.deleteFile).toHaveBeenCalledWith(newKey);
    });

    it('remove a foto mesmo quando o storage falha ao apagar o arquivo', async () => {
      addExtra(1);
      storageService.deleteFile.mockRejectedValueOnce(new Error('MinIO fora'));

      await expect(
        service.removeImage('existing-id', 'extra-1'),
      ).resolves.toBeUndefined();
      expect(images).toEqual([]);
    });

    it('excluir o produto apaga as outras fotos mesmo se o storage falhar numa', async () => {
      repository.findOneBy.mockResolvedValueOnce({ ...product });
      addExtra(1);
      addExtra(2);
      storageService.deleteFile.mockRejectedValueOnce(new Error('MinIO fora'));

      await expect(service.remove('existing-id')).resolves.toBeUndefined();
      expect(storageService.deleteFile.mock.calls).toEqual([
        ['products/main.jpg'],
        ['products/extra-1.jpg'],
        ['products/extra-2.jpg'],
      ]);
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

    it('exclui o produto mesmo quando o storage falha ao apagar a foto', async () => {
      repository.findOneBy.mockResolvedValueOnce(existingProduct);
      storageService.deleteFile.mockRejectedValueOnce(new Error('MinIO fora'));

      await expect(service.remove('existing-id')).resolves.toBeUndefined();

      expect(repository.delete).toHaveBeenCalledWith('existing-id');
    });
  });

  describe('update', () => {
    it('atualiza apenas os campos enviados', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());
      const partialDto: UpdateProductDto = { name: 'Refrigerante 2L Zero' };

      const result = await service.update('existing-id', partialDto, undefined);

      expect(result).toMatchObject({
        id: 'existing-id',
        name: 'Refrigerante 2L Zero',
        category: 'Bebidas',
        basePrice: 1090,
        costPrice: 400,
        stockQuantity: 5,
        minStock: 0,
        idealStock: 0,
        location: null,
        sublocation: null,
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

    it('atualiza o preço base e o desconto do Pix quando enviados', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      const result = await service.update(
        'existing-id',
        { basePrice: 2090, pixDiscountPercent: 5 },
        undefined,
      );

      expect(result).toMatchObject({ basePrice: 2090, pixDiscountPercent: 5 });
    });

    it('confere o preço base novo com o desconto que já estava gravado', async () => {
      repository.findOneBy.mockResolvedValueOnce({
        ...buildExistingProduct(),
        pixDiscountPercent: 99.99,
      });

      await expect(
        service.update('existing-id', { basePrice: 1 }, undefined),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('atualiza minStock sem mexer no saldo', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      const result = await service.update(
        'existing-id',
        { minStock: 8 },
        undefined,
      );

      expect(result.minStock).toBe(8);
      expect(result.stockQuantity).toBe(5);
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

    it('só apaga a foto antiga depois de gravar o produto', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      await service.update('existing-id', {}, buildFile());

      expect(repository.save.mock.invocationCallOrder[0]).toBeLessThan(
        storageService.deleteFile.mock.invocationCallOrder[0],
      );
    });

    it('se o save falhar, mantém a foto antiga e apaga a nova', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());
      const saveError = new Error('banco fora');
      repository.save.mockRejectedValueOnce(saveError);

      await expect(service.update('existing-id', {}, buildFile())).rejects.toBe(
        saveError,
      );

      const newKey = storageService.uploadFile.mock.calls[0][0].key;
      expect(storageService.deleteFile).toHaveBeenCalledOnce();
      expect(storageService.deleteFile).toHaveBeenCalledWith(newKey);
      expect(storageService.deleteFile).not.toHaveBeenCalledWith(
        'products/old.jpg',
      );
    });

    it('se o save falhar e o storage também, devolve o erro do save', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());
      const saveError = new Error('banco fora');
      repository.save.mockRejectedValueOnce(saveError);
      storageService.deleteFile.mockRejectedValueOnce(new Error('MinIO fora'));

      await expect(service.update('existing-id', {}, buildFile())).rejects.toBe(
        saveError,
      );
    });

    it('código de barras repetido na corrida também apaga a foto nova', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());
      repository.save.mockRejectedValueOnce(
        new QueryFailedError(
          'UPDATE',
          [],
          Object.assign(new Error('duplicate key'), { code: '23505' }),
        ),
      );

      await expect(
        service.update('existing-id', {}, buildFile()),
      ).rejects.toBeInstanceOf(ConflictException);

      const newKey = storageService.uploadFile.mock.calls[0][0].key;
      expect(storageService.deleteFile).toHaveBeenCalledWith(newKey);
      expect(storageService.deleteFile).not.toHaveBeenCalledWith(
        'products/old.jpg',
      );
    });

    it('grava a foto nova mesmo quando o storage falha ao apagar a antiga', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());
      storageService.deleteFile.mockRejectedValueOnce(new Error('MinIO fora'));

      const result = await service.update('existing-id', {}, buildFile());

      expect(result.imageKey).toBe(
        storageService.uploadFile.mock.calls[0][0].key,
      );
      expect(storageService.deleteFile).toHaveBeenCalledWith(
        'products/old.jpg',
      );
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

    it('liga e desliga o destaque na vitrine quando enviado', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());
      const featured = await service.update(
        'existing-id',
        { isFeatured: true },
        undefined,
      );
      expect(featured.isFeatured).toBe(true);

      repository.findOneBy.mockResolvedValueOnce({
        ...buildExistingProduct(),
        isFeatured: true,
      });
      const unfeatured = await service.update(
        'existing-id',
        { isFeatured: false },
        undefined,
      );
      expect(unfeatured.isFeatured).toBe(false);
    });

    it('mantém o destaque quando não enviado, e não mexe no catálogo', async () => {
      repository.findOneBy.mockResolvedValueOnce({
        ...buildExistingProduct(),
        isActiveInCatalog: false,
        isFeatured: true,
      });

      const result = await service.update(
        'existing-id',
        { name: 'Refrigerante 2L Zero' },
        undefined,
      );

      expect(result.isFeatured).toBe(true);
      expect(result.isActiveInCatalog).toBe(false);
    });

    it('atualiza a marca e o detalhe quando enviados', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      const result = await service.update(
        'existing-id',
        { brand: 'Fazenda Caparaó', variant: '100% Arábica' },
        undefined,
      );

      expect(result).toMatchObject({
        brand: 'Fazenda Caparaó',
        variant: '100% Arábica',
      });
    });

    it('apaga a marca e o detalhe quando vêm null (texto vazio)', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      const result = await service.update(
        'existing-id',
        { brand: null, variant: null },
        undefined,
      );

      expect(result.brand).toBeNull();
      expect(result.variant).toBeNull();
    });

    it('mantém a marca e o detalhe quando não enviados', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      const result = await service.update(
        'existing-id',
        { name: 'Refrigerante 2L Zero' },
        undefined,
      );

      expect(result).toMatchObject({
        brand: 'Cola Sul',
        variant: 'Garrafa PET',
      });
    });

    it('troca a coleção e as características quando enviadas', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      const result = await service.update(
        'existing-id',
        { collection: null, highlights: ['Gelada', 'Sem açúcar'] },
        undefined,
      );

      expect(result.collection).toBeNull();
      expect(result.highlights).toEqual(['Gelada', 'Sem açúcar']);
    });

    it('mantém a coleção e as características quando não enviadas', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      const result = await service.update(
        'existing-id',
        { name: 'X' },
        undefined,
      );

      expect(result).toMatchObject({
        collection: 'Linha Verão',
        highlights: ['Sem açúcar'],
      });
    });

    it('mantém o código de barras quando não enviado', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      const result = await service.update(
        'existing-id',
        { name: 'Refrigerante 2L Zero' },
        undefined,
      );

      expect(result.barcode).toBe('7891033481026');
    });

    it('apaga o código de barras quando vem null', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      const result = await service.update(
        'existing-id',
        { barcode: null },
        undefined,
      );

      expect(result.barcode).toBeNull();
    });

    it('aceita reenviar o próprio código de barras', async () => {
      const existing = buildExistingProduct();
      repository.findOneBy
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce(existing);

      const result = await service.update(
        'existing-id',
        { barcode: '7891033481026' },
        undefined,
      );

      expect(result.barcode).toBe('7891033481026');
    });

    it('recusa o código de barras de outro produto', async () => {
      repository.findOneBy
        .mockResolvedValueOnce(buildExistingProduct())
        .mockResolvedValueOnce({ id: 'other-id' });

      await expect(
        service.update('existing-id', { barcode: '96385074' }, undefined),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(repository.save).not.toHaveBeenCalled();
    });

    // Promoção (#243): fica no próprio produto, uma por vez.
    describe('promoção', () => {
      const promotion = {
        type: 'percent' as const,
        value: 20,
        startsOn: '2026-11-01',
        endsOn: '2026-11-10',
      };

      it('grava a promoção no produto e devolve as fotos junto', async () => {
        repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

        const result = await service.setPromotion('existing-id', promotion);

        expect(result).toMatchObject({
          promotionType: 'percent',
          promotionValue: 20,
          promotionStartsOn: '2026-11-01',
          promotionEndsOn: '2026-11-10',
          extraImages: [],
        });
        expect(repository.save).toHaveBeenCalledOnce();
      });

      it('uma promoção nova substitui a que havia', async () => {
        repository.findOneBy.mockResolvedValueOnce({
          ...buildExistingProduct(),
          promotionType: 'fixed',
          promotionValue: 100,
          promotionStartsOn: '2026-10-01',
          promotionEndsOn: '2026-10-05',
        });

        const result = await service.setPromotion('existing-id', promotion);

        expect(result).toMatchObject({
          promotionType: 'percent',
          promotionValue: 20,
          promotionStartsOn: '2026-11-01',
        });
      });

      it('encerrar apaga a promoção', async () => {
        repository.findOneBy.mockResolvedValueOnce({
          ...buildExistingProduct(),
          promotionType: 'percent',
          promotionValue: 20,
          promotionStartsOn: '2026-11-01',
          promotionEndsOn: '2026-11-10',
        });

        const result = await service.endPromotion('existing-id');

        expect(result).toMatchObject({
          promotionType: null,
          promotionValue: null,
          promotionStartsOn: null,
          promotionEndsOn: null,
        });
      });

      it('recusa desconto fixo maior que o preço, sem gravar', async () => {
        repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

        await expect(
          service.setPromotion('existing-id', {
            ...promotion,
            type: 'fixed',
            value: 5000,
          }),
        ).rejects.toThrow(PROMOTION_FIXED_MESSAGE);
        expect(repository.save).not.toHaveBeenCalled();
      });

      it('recusa fim antes do início, sem gravar', async () => {
        repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

        await expect(
          service.setPromotion('existing-id', {
            ...promotion,
            startsOn: '2026-11-10',
            endsOn: '2026-11-01',
          }),
        ).rejects.toThrow(PROMOTION_PERIOD_MESSAGE);
        expect(repository.save).not.toHaveBeenCalled();
      });

      it('recusa promoção e encerramento de produto que não existe', async () => {
        await expect(
          service.setPromotion('missing-id', promotion),
        ).rejects.toBeInstanceOf(NotFoundException);
        await expect(service.endPromotion('missing-id')).rejects.toBeInstanceOf(
          NotFoundException,
        );
      });

      it('recusa um preço novo em que o desconto fixo agendado não cabe', async () => {
        repository.findOneBy.mockResolvedValueOnce({
          ...buildExistingProduct(),
          promotionType: 'fixed',
          promotionValue: 1000,
          promotionStartsOn: '2999-01-01',
          promotionEndsOn: '2999-01-31',
        });

        await expect(
          service.update('existing-id', { basePrice: 900 }, undefined),
        ).rejects.toThrow(PROMOTION_FIXED_MESSAGE);
        expect(repository.save).not.toHaveBeenCalled();
      });
    });
  });

  describe('subcategoria', () => {
    it('cadastra o produto com a subcategoria da categoria dele', async () => {
      const result = await service.create(
        { ...dto, subcategoryId: 'sub-refri' },
        buildFile(),
      );

      expect(subcategoriesService.resolveForCategory).toHaveBeenCalledWith(
        'sub-refri',
        'Bebidas',
      );
      expect(result).toMatchObject({
        subcategoryId: 'sub-refri',
        subcategory: expect.objectContaining({ name: 'Refrigerantes' }),
      });
    });

    it('cadastra o produto sem subcategoria, só com a categoria', async () => {
      const result = await service.create(dto, buildFile());

      expect(subcategoriesService.resolveForCategory).not.toHaveBeenCalled();
      expect(result).toMatchObject({
        category: 'Bebidas',
        subcategoryId: null,
      });
    });

    it('recusa subcategoria de outra categoria antes de subir a foto', async () => {
      await expect(
        service.create({ ...dto, subcategoryId: 'sub-graos' }, buildFile()),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(storageService.uploadFile).not.toHaveBeenCalled();
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('troca e tira a subcategoria na edição, gravando id e relação juntos', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());
      const changed = await service.update(
        'existing-id',
        { subcategoryId: 'sub-refri' },
        undefined,
      );
      expect(changed).toMatchObject({
        subcategoryId: 'sub-refri',
        subcategory: expect.objectContaining({ id: 'sub-refri' }),
      });

      repository.findOneBy.mockResolvedValueOnce(changed);
      const cleared = await service.update(
        'existing-id',
        { subcategoryId: null },
        undefined,
      );
      expect(cleared).toMatchObject({ subcategoryId: null, subcategory: null });
    });

    it('recusa na edição a subcategoria de outra categoria, sem gravar', async () => {
      repository.findOneBy.mockResolvedValueOnce(buildExistingProduct());

      await expect(
        service.update(
          'existing-id',
          { subcategoryId: 'sub-graos' },
          undefined,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('trocar só a categoria tira a subcategoria da categoria anterior', async () => {
      categoriesService.resolveName.mockResolvedValueOnce('Alimentos');
      repository.findOneBy.mockResolvedValueOnce({
        ...buildExistingProduct(),
        subcategoryId: 'sub-refri',
      });

      const result = await service.update(
        'existing-id',
        { category: 'Alimentos' },
        undefined,
      );

      expect(result).toMatchObject({
        category: 'Alimentos',
        subcategoryId: null,
        subcategory: null,
      });
    });

    it('filtra a listagem por categoria e subcategoria', async () => {
      await service.findAll({
        category: ' bebidas ',
        subcategoryId: 'sub-refri',
      });

      expect(repository.find).toHaveBeenCalledWith({
        where: { category: 'Bebidas', subcategoryId: 'sub-refri' },
        relations: { extraImages: true },
      });
    });

    it('filtra o catálogo pelo par, só entre os ativos', async () => {
      await service.findAllActiveInCatalog({
        category: 'Bebidas',
        subcategoryId: 'sub-refri',
      });

      expect(repository.find).toHaveBeenCalledWith({
        where: {
          category: 'Bebidas',
          subcategoryId: 'sub-refri',
          isActiveInCatalog: true,
        },
        relations: { extraImages: true },
      });
    });

    it('devolve lista vazia, sem consultar, para categoria que não existe', async () => {
      const result = await service.findAll({ category: 'Inexistente' });

      expect(result).toEqual([]);
      expect(repository.find).not.toHaveBeenCalled();
    });
  });

  describe('findByCode (#308)', () => {
    const stored = {
      id: 'scanned-id',
      code: 'Y5ZQC',
      barcode: '7891033481026',
    } as Product;

    beforeEach(() => {
      repository.findOneBy.mockImplementation(
        async (where: Partial<Product>) =>
          (where.barcode && where.barcode === stored.barcode) ||
          (where.code && where.code === stored.code)
            ? stored
            : null,
      );
    });

    it('acha pelo código de barras lido', async () => {
      await expect(service.findByCode(' 7891033481026 ')).resolves.toBe(stored);
    });

    it('acha pelo código interno com "#" e em minúsculas', async () => {
      await expect(service.findByCode('#y5zqc')).resolves.toBe(stored);
    });

    it('código não cadastrado dá 404 com o código na mensagem', async () => {
      const attempt = service.findByCode('0000000000000');

      await expect(attempt).rejects.toBeInstanceOf(NotFoundException);
      await expect(attempt).rejects.toThrow(
        'Nenhum produto com o código 0000000000000.',
      );
    });

    it('código vazio dá 404 sem consultar o banco', async () => {
      await expect(service.findByCode('  ')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.findOneBy).not.toHaveBeenCalled();
    });
  });

  describe('fornecedor do produto (#306)', () => {
    it('cadastra o produto ligado a um fornecedor que existe', async () => {
      const product = await service.create(
        { ...dto, supplierId: SUPPLIER.id },
        buildFile(),
      );

      expect(product.supplierId).toBe(SUPPLIER.id);
    });

    it('sem fornecedor, o produto nasce com supplierId null', async () => {
      const product = await service.create(dto, buildFile());

      expect(product.supplierId).toBeNull();
    });

    it('supplierId inexistente dá 400 e não sobe a foto', async () => {
      await expect(
        service.create(
          { ...dto, supplierId: MISSING_SUPPLIER_ID },
          buildFile(),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(storageService.uploadFile).not.toHaveBeenCalled();
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('a edição liga, troca e tira (null) o fornecedor', async () => {
      const existing = { id: 'existing-id', supplierId: null } as Product;
      repository.findOneBy.mockResolvedValue({ ...existing });

      const linked = await service.update(
        'existing-id',
        { supplierId: SUPPLIER.id },
        undefined,
      );
      expect(linked.supplierId).toBe(SUPPLIER.id);

      repository.findOneBy.mockResolvedValue({
        ...existing,
        supplierId: SUPPLIER.id,
      });
      const unlinked = await service.update(
        'existing-id',
        { supplierId: null },
        undefined,
      );
      expect(unlinked.supplierId).toBeNull();
    });

    it('a edição com supplierId inexistente dá 400 e não grava', async () => {
      repository.findOneBy.mockResolvedValue({
        id: 'existing-id',
        supplierId: null,
      });

      await expect(
        service.update(
          'existing-id',
          { supplierId: MISSING_SUPPLIER_ID },
          undefined,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('a resposta traz o nome do fornecedor de cada produto', async () => {
      const [withSupplier, without] = await service.toResponses(
        [
          {
            id: 'a',
            basePrice: 1000,
            pixDiscountPercent: 0,
            supplierId: SUPPLIER.id,
          },
          { id: 'b', basePrice: 1000, pixDiscountPercent: 0, supplierId: null },
        ] as Product[],
        3,
      );

      expect(withSupplier).toMatchObject({
        supplierId: SUPPLIER.id,
        supplierName: 'Distrib. Elétrica',
      });
      expect(without).toMatchObject({ supplierId: null, supplierName: null });
      expect(suppliersService.findByIds).toHaveBeenCalledWith([SUPPLIER.id]);
    });
  });

  describe('fillMissingCodes', () => {
    it('gera o code só dos produtos que estão sem', async () => {
      productsWithoutCode = [
        { id: 'old-1', codeNumber: 1 },
        { id: 'old-2', codeNumber: 2 },
      ];

      await service.fillMissingCodes();

      expect(repository.update).toHaveBeenCalledTimes(2);
      expect(repository.update).toHaveBeenCalledWith('old-1', {
        code: encodeProductCode(1),
      });
      expect(repository.update).toHaveBeenCalledWith('old-2', {
        code: encodeProductCode(2),
      });
    });

    it('não faz nada quando todos já têm code', async () => {
      await service.fillMissingCodes();

      expect(repository.update).not.toHaveBeenCalled();
    });
  });
});
