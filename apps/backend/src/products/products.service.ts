import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { CategoriesService } from '../categories/categories.service.js';
import { Subcategory } from '../categories/entities/subcategory.entity.js';
import { SubcategoriesService } from '../categories/subcategories.service.js';
import { StockMovement } from '../stock/entities/stock-movement.entity.js';
import { storeDateKey } from '../stock/store-date.util.js';
import { StorageService } from '../storage/storage.service.js';
import { SuppliersService } from '../suppliers/suppliers.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { ProductFilterQueryDto } from './dto/product-filter-query.dto.js';
import { ProductResponseDto } from './dto/product-response.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ProductImage } from './entities/product-image.entity.js';
import { Product } from './entities/product.entity.js';
import { PRODUCT_IMAGES_MAX_TOTAL } from './product-limits.js';
import { encodeProductCode } from './product-code.util.js';
import {
  describeUnknownCodes,
  findProductByCode,
} from './product-lookup.util.js';
import { assertPayablePixPrice } from './pricing.util.js';
import {
  assertPromotionFitsPrice,
  assertValidPromotion,
  type Promotion,
} from './promotion.util.js';

const IMAGE_EXTENSION_BY_MIME_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const IMAGES_LIMIT_MESSAGE = `O produto já tem ${PRODUCT_IMAGES_MAX_TOTAL} fotos, o limite (a principal e mais ${PRODUCT_IMAGES_MAX_TOTAL - 1}).`;

const DUPLICATE_BARCODE_MESSAGE = 'barcode já cadastrado em outro produto.';
// Código do Postgres para violação de UNIQUE.
const UNIQUE_VIOLATION = '23505';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string } | undefined)?.code ===
      UNIQUE_VIOLATION
  );
}

@Injectable()
export class ProductsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
    @InjectRepository(ProductImage)
    private readonly imagesRepository: Repository<ProductImage>,
    private readonly storageService: StorageService,
    private readonly categoriesService: CategoriesService,
    private readonly subcategoriesService: SubcategoriesService,
    private readonly suppliersService: SuppliersService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.fillMissingCodes();
  }

  /**
   * Gera o code dos produtos que estão sem: os que já existiam quando a
   * coluna entrou e um cadastro que tenha falhado entre o save e o update do
   * create. Pode rodar quantas vezes for: só mexe em quem está sem code.
   */
  async fillMissingCodes(): Promise<void> {
    const products = await this.productsRepository
      .createQueryBuilder('product')
      .select('product.id')
      .addSelect('product.codeNumber')
      .where('product.code IS NULL')
      .getMany();
    for (const product of products) {
      await this.productsRepository.update(product.id, {
        code: encodeProductCode(product.codeNumber),
      });
    }
  }

  async create(
    dto: CreateProductDto,
    file: Express.Multer.File | undefined,
  ): Promise<Product> {
    if (!file) {
      throw new BadRequestException('image é obrigatória.');
    }

    const category = await this.categoriesService.resolveName(dto.category);
    if (!category) {
      throw new BadRequestException('category inválida.');
    }
    // Antes da foto também: subcategoria de outra categoria é 400.
    const subcategory = dto.subcategoryId
      ? await this.subcategoriesService.resolveForCategory(
          dto.subcategoryId,
          category,
        )
      : null;
    const pixDiscountPercent = dto.pixDiscountPercent ?? 0;
    assertPayablePixPrice(dto.basePrice, pixDiscountPercent);
    const supplierId = await this.resolveSupplierId(dto.supplierId);
    // Antes de subir a foto, para um código de barras repetido não deixar
    // uma imagem sem produto no storage.
    await this.ensureBarcodeIsFree(dto.barcode);

    const { key, url } = await this.uploadProductImage(file);

    const initialStock = dto.stockQuantity ?? 0;
    const product = this.productsRepository.create({
      name: dto.name,
      category,
      subcategoryId: subcategory?.id ?? null,
      subcategory,
      brand: dto.brand ?? null,
      variant: dto.variant ?? null,
      collection: dto.collection ?? null,
      highlights: dto.highlights ?? [],
      basePrice: dto.basePrice,
      pixDiscountPercent,
      costPrice: dto.costPrice ?? 0,
      stockQuantity: initialStock,
      // Sem mínimo no cadastro, o produto usa o mínimo padrão da loja.
      minStock: dto.minStock ?? null,
      description: dto.description ?? null,
      barcode: dto.barcode ?? null,
      supplierId,
      imageUrl: url,
      imageKey: key,
      isFeatured: dto.isFeatured ?? false,
    });

    // O codeNumber só existe depois do INSERT (volta no RETURNING); o code
    // vem dele. A busca no fim devolve o produto sem o codeNumber, que tem
    // select: false.
    let saved: Product;
    if (initialStock > 0) {
      saved = await this.saveWithInitialStock(product, initialStock);
    } else {
      saved = await this.saveProduct(product);
      await this.productsRepository.update(saved.id, {
        code: encodeProductCode(saved.codeNumber),
      });
    }
    return this.productsRepository.findOneByOrFail({ id: saved.id });
  }

  // As listas vêm com as fotos adicionais; a ordem delas sai do position,
  // nos DTOs.
  async findAll(filter: ProductFilterQueryDto = {}): Promise<Product[]> {
    const where = await this.filterWhere(filter);
    if (!where) return [];
    return this.productsRepository.find({
      where,
      relations: { extraImages: true },
    });
  }

  /**
   * O produto do código de barras ou do código interno: a leitura do leitor
   * na entrada (#308). 404 com o código quando não existe.
   */
  async findByCode(code: string): Promise<Product> {
    const product = await findProductByCode(
      (where) => this.productsRepository.findOneBy(where),
      code,
    );
    if (!product) {
      throw new NotFoundException(describeUnknownCodes([code]));
    }
    return product;
  }

  /**
   * Os produtos no formato do ERP, com o nome do fornecedor de cada um.
   * `defaultMinStock`: o mínimo padrão da loja, para quem não tem o próprio.
   */
  async toResponses(
    products: Product[],
    defaultMinStock: number,
  ): Promise<ProductResponseDto[]> {
    const suppliers = await this.suppliersService.findByIds(
      products
        .map((product) => product.supplierId)
        .filter((id): id is string => Boolean(id)),
    );
    // O mesmo instante para a lista toda: a promoção vale ou não para todos.
    const now = new Date();
    return products.map((product) =>
      ProductResponseDto.fromProduct(product, defaultMinStock, suppliers, now),
    );
  }

  async findAllActiveInCatalog(
    filter: ProductFilterQueryDto = {},
  ): Promise<Product[]> {
    const where = await this.filterWhere(filter);
    if (!where) return [];
    return this.productsRepository.find({
      where: { ...where, isActiveInCatalog: true },
      relations: { extraImages: true },
    });
  }

  /**
   * O where do filtro por categoria e subcategoria; null quando a categoria
   * pedida não existe (a lista sai vazia). A categoria aceita a mesma grafia
   * do cadastro, porque o produto guarda o nome canônico.
   */
  private async filterWhere(
    filter: ProductFilterQueryDto,
  ): Promise<{ category?: string; subcategoryId?: string } | null> {
    const where: { category?: string; subcategoryId?: string } = {};
    if (filter.category !== undefined) {
      const category = await this.categoriesService.resolveName(
        filter.category,
      );
      if (!category) return null;
      where.category = category;
    }
    if (filter.subcategoryId !== undefined) {
      where.subcategoryId = filter.subcategoryId;
    }
    return where;
  }

  async remove(id: string): Promise<void> {
    const product = await this.productsRepository.findOneBy({ id });
    if (!product) {
      throw new NotFoundException(`Produto ${id} não encontrado.`);
    }
    // As linhas das fotos adicionais saem junto (CASCADE); os arquivos, não.
    const extraImages = await this.imagesRepository.findBy({ productId: id });

    await this.productsRepository.delete(id);
    // O produto já saiu: uma falha no storage só deixa a foto órfã.
    await this.deleteImageQuietly(product.imageKey);
    for (const image of extraImages) {
      await this.deleteImageQuietly(image.key);
    }
  }

  /**
   * Acrescenta uma foto adicional depois das que o produto já tem. A
   * principal conta no limite de PRODUCT_IMAGES_MAX_TOTAL.
   */
  async addImage(
    id: string,
    file: Express.Multer.File | undefined,
  ): Promise<Product> {
    if (!file) {
      throw new BadRequestException('image é obrigatória.');
    }
    const product = await this.productsRepository.findOneBy({ id });
    if (!product) {
      throw new NotFoundException(`Produto ${id} não encontrado.`);
    }
    const extraImages = await this.findExtraImages(id);
    // Antes de subir o arquivo, para não deixar foto sem produto no storage.
    if (extraImages.length + 1 >= PRODUCT_IMAGES_MAX_TOTAL) {
      throw new BadRequestException(IMAGES_LIMIT_MESSAGE);
    }

    const { key, url } = await this.uploadProductImage(file);
    const lastPosition = extraImages.at(-1)?.position ?? 0;
    let image: ProductImage;
    try {
      image = await this.imagesRepository.save(
        this.imagesRepository.create({
          productId: id,
          url,
          key,
          position: lastPosition + 1,
        }),
      );
    } catch (error) {
      // Sem a linha, ninguém usa o arquivo novo.
      await this.deleteImageQuietly(key);
      throw error;
    }
    product.extraImages = [...extraImages, image];
    return product;
  }

  /** Remove uma foto adicional e o arquivo dela no storage. */
  async removeImage(id: string, imageId: string): Promise<void> {
    const image = await this.imagesRepository.findOneBy({
      id: imageId,
      productId: id,
    });
    if (!image) {
      throw new NotFoundException(
        `Foto ${imageId} não encontrada no produto ${id}.`,
      );
    }
    await this.imagesRepository.delete(image.id);
    // A foto já saiu do produto: uma falha no storage só a deixa órfã.
    await this.deleteImageQuietly(image.key);
  }

  private findExtraImages(productId: string): Promise<ProductImage[]> {
    return this.imagesRepository.find({
      where: { productId },
      order: { position: 'ASC' },
    });
  }

  async update(
    id: string,
    dto: UpdateProductDto,
    file: Express.Multer.File | undefined,
  ): Promise<Product> {
    const product = await this.productsRepository.findOneBy({ id });
    if (!product) {
      throw new NotFoundException(`Produto ${id} não encontrado.`);
    }

    if (dto.name !== undefined) product.name = dto.name;
    // Vazio chega como null (emptyTextToNull) e apaga o valor gravado.
    if (dto.brand !== undefined) product.brand = dto.brand;
    if (dto.variant !== undefined) product.variant = dto.variant;
    if (dto.collection !== undefined) product.collection = dto.collection;
    if (dto.highlights !== undefined) product.highlights = dto.highlights;
    if (dto.basePrice !== undefined) product.basePrice = dto.basePrice;
    if (dto.pixDiscountPercent !== undefined) {
      product.pixDiscountPercent = dto.pixDiscountPercent;
    }
    // O PATCH pode mandar só o preço ou só o desconto: confere os dois juntos,
    // e com a promoção vigente ou agendada (um desconto fixo de R$ 20 não
    // cabe num preço novo de R$ 15).
    if (dto.basePrice !== undefined || dto.pixDiscountPercent !== undefined) {
      assertPayablePixPrice(product.basePrice, product.pixDiscountPercent);
      assertPromotionFitsPrice(
        product,
        product.basePrice,
        product.pixDiscountPercent,
      );
    }
    if (dto.costPrice !== undefined) product.costPrice = dto.costPrice;
    if (dto.minStock !== undefined) product.minStock = dto.minStock;
    if (dto.description !== undefined) product.description = dto.description;
    if (dto.barcode !== undefined) {
      await this.ensureBarcodeIsFree(dto.barcode, product.id);
      product.barcode = dto.barcode;
    }
    if (dto.isActiveInCatalog !== undefined) {
      product.isActiveInCatalog = dto.isActiveInCatalog;
    }
    if (dto.isFeatured !== undefined) product.isFeatured = dto.isFeatured;
    if (dto.supplierId !== undefined) {
      product.supplierId = await this.resolveSupplierId(dto.supplierId);
    }

    if (dto.category !== undefined) {
      const category = await this.categoriesService.resolveName(dto.category);
      if (!category) {
        throw new BadRequestException('category inválida.');
      }
      product.category = category;
    }

    if (dto.subcategoryId !== undefined) {
      await this.applySubcategory(product, dto.subcategoryId);
    } else if (dto.category !== undefined && product.subcategoryId) {
      // PROVISÓRIO (a confirmar com o PO): trocar só a categoria tira a
      // subcategoria que era da categoria anterior, em vez de recusar.
      await this.applySubcategory(product, product.subcategoryId).catch(() =>
        this.applySubcategory(product, null),
      );
    }

    let saved: Product;
    if (!file) {
      saved = await this.saveProduct(product);
    } else {
      // A foto antiga só sai depois do save: se ele falhar, o produto
      // continua apontando para ela, e a nova, que ninguém usa, é apagada.
      const oldImageKey = product.imageKey;
      const { key, url } = await this.uploadProductImage(file);
      product.imageUrl = url;
      product.imageKey = key;
      try {
        saved = await this.saveProduct(product);
      } catch (error) {
        await this.deleteImageQuietly(key);
        throw error;
      }
      await this.deleteImageQuietly(oldImageKey);
    }
    // A resposta do PATCH traz as fotos, como o GET.
    saved.extraImages = await this.findExtraImages(id);
    return saved;
  }

  /**
   * Grava a promoção do produto (#243), no lugar da que houver: uma por
   * produto. Recusa o que não cabe no preço atual (ver assertValidPromotion).
   */
  async setPromotion(id: string, promotion: Promotion): Promise<Product> {
    const product = await this.findOrFail(id);
    assertValidPromotion(
      promotion,
      product.basePrice,
      product.pixDiscountPercent,
    );
    product.promotionType = promotion.type;
    product.promotionValue = promotion.value;
    product.promotionStartsOn = promotion.startsOn;
    product.promotionEndsOn = promotion.endsOn;
    return this.saveWithImages(product);
  }

  /** Apaga a promoção: o produto volta ao preço normal na hora. */
  async endPromotion(id: string): Promise<Product> {
    const product = await this.findOrFail(id);
    product.promotionType = null;
    product.promotionValue = null;
    product.promotionStartsOn = null;
    product.promotionEndsOn = null;
    return this.saveWithImages(product);
  }

  private async findOrFail(id: string): Promise<Product> {
    const product = await this.productsRepository.findOneBy({ id });
    if (!product) {
      throw new NotFoundException(`Produto ${id} não encontrado.`);
    }
    return product;
  }

  // A resposta traz as fotos, como o GET.
  private async saveWithImages(product: Product): Promise<Product> {
    const saved = await this.productsRepository.save(product);
    saved.extraImages = await this.findExtraImages(product.id);
    return saved;
  }

  // Grava o id e a relação juntos: com a relação carregada (eager), o
  // TypeORM salvaria a antiga se só o id mudasse.
  private async applySubcategory(
    product: Product,
    subcategoryId: string | null,
  ): Promise<void> {
    const subcategory: Subcategory | null = subcategoryId
      ? await this.subcategoriesService.resolveForCategory(
          subcategoryId,
          product.category,
        )
      : null;
    product.subcategoryId = subcategory?.id ?? null;
    product.subcategory = subcategory;
  }

  // O fornecedor precisa existir (400 se não); null ou vazio tira o vínculo.
  private async resolveSupplierId(
    supplierId: string | null | undefined,
  ): Promise<string | null> {
    if (!supplierId) return null;
    return (await this.suppliersService.findForLink(supplierId)).id;
  }

  // O mesmo código de barras em dois produtos faria o leitor achar o
  // produto errado.
  private async ensureBarcodeIsFree(
    barcode: string | null | undefined,
    productId?: string,
  ): Promise<void> {
    if (!barcode) return;
    const owner = await this.productsRepository.findOneBy({ barcode });
    if (owner && owner.id !== productId) {
      throw new ConflictException(DUPLICATE_BARCODE_MESSAGE);
    }
  }

  /**
   * Grava o produto, o code e a movimentação "initial" juntos: o saldo do
   * cadastro nunca fica sem a linha que explica de onde veio.
   */
  private async saveWithInitialStock(
    product: Product,
    initialStock: number,
  ): Promise<Product> {
    try {
      return await this.productsRepository.manager.transaction(
        async (manager) => {
          const saved = await manager.save(Product, product);
          await manager.update(
            Product,
            { id: saved.id },
            { code: encodeProductCode(saved.codeNumber) },
          );
          await manager.insert(StockMovement, {
            productId: saved.id,
            type: 'initial',
            quantity: initialStock,
            previousStock: 0,
            resultingStock: initialStock,
            date: storeDateKey(new Date()),
            unitCost: product.costPrice > 0 ? product.costPrice : null,
            reason: 'Cadastro do produto',
          });
          return saved;
        },
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(DUPLICATE_BARCODE_MESSAGE);
      }
      throw error;
    }
  }

  private async saveProduct(product: Product): Promise<Product> {
    try {
      return await this.productsRepository.save(product);
    } catch (error) {
      // Corrida: outra requisição gravou o mesmo código de barras entre a
      // conferência e o save.
      if (isUniqueViolation(error)) {
        throw new ConflictException(DUPLICATE_BARCODE_MESSAGE);
      }
      throw error;
    }
  }

  // Apagar uma foto que ninguém mais usa não pode derrubar a operação: a
  // falha vai para o log e a foto fica órfã no storage.
  private async deleteImageQuietly(key: string): Promise<void> {
    try {
      await this.storageService.deleteFile(key);
    } catch (error) {
      this.logger.warn(
        `Não foi possível apagar a foto ${key} do storage: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private async uploadProductImage(
    file: Express.Multer.File,
  ): ReturnType<StorageService['uploadFile']> {
    const extension = IMAGE_EXTENSION_BY_MIME_TYPE[file.mimetype] ?? 'bin';
    return this.storageService.uploadFile({
      key: `products/${randomUUID()}.${extension}`,
      buffer: file.buffer,
      contentType: file.mimetype,
    });
  }
}
