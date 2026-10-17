import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CategoriesService } from '../categories/categories.service.js';
import { StorageService } from '../storage/storage.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { Product } from './entities/product.entity.js';

const IMAGE_EXTENSION_BY_MIME_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
    private readonly storageService: StorageService,
    private readonly categoriesService: CategoriesService,
  ) {}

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

    const { key, url } = await this.uploadProductImage(file);

    const product = this.productsRepository.create({
      name: dto.name,
      category,
      cashPrice: dto.cashPrice,
      cardPrice: dto.cardPrice,
      costPrice: dto.costPrice ?? 0,
      description: dto.description ?? null,
      imageUrl: url,
      imageKey: key,
    });

    return this.productsRepository.save(product);
  }

  async findAll(): Promise<Product[]> {
    return this.productsRepository.find();
  }

  async findAllActiveInCatalog(): Promise<Product[]> {
    return this.productsRepository.find({
      where: { isActiveInCatalog: true },
    });
  }

  async remove(id: string): Promise<void> {
    const product = await this.productsRepository.findOneBy({ id });
    if (!product) {
      throw new NotFoundException(`Produto ${id} não encontrado.`);
    }

    await this.productsRepository.delete(id);
    await this.storageService.deleteFile(product.imageKey);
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
    if (dto.cashPrice !== undefined) product.cashPrice = dto.cashPrice;
    if (dto.cardPrice !== undefined) product.cardPrice = dto.cardPrice;
    if (dto.costPrice !== undefined) product.costPrice = dto.costPrice;
    if (dto.stockQuantity !== undefined) {
      product.stockQuantity = dto.stockQuantity;
    }
    if (dto.description !== undefined) product.description = dto.description;
    if (dto.isActiveInCatalog !== undefined) {
      product.isActiveInCatalog = dto.isActiveInCatalog;
    }

    if (dto.category !== undefined) {
      const category = await this.categoriesService.resolveName(dto.category);
      if (!category) {
        throw new BadRequestException('category inválida.');
      }
      product.category = category;
    }

    if (file) {
      const oldImageKey = product.imageKey;
      const { key, url } = await this.uploadProductImage(file);
      product.imageUrl = url;
      product.imageKey = key;
      await this.storageService.deleteFile(oldImageKey);
    }

    return this.productsRepository.save(product);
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
