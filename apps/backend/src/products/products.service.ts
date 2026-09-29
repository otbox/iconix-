import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StorageService } from '../storage/storage.service.js';
import { normalizeCategory } from '../common/constants/product-categories.constant.js';
import { CreateProductDto } from './dto/create-product.dto.js';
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
  ) {}

  async create(
    dto: CreateProductDto,
    file: Express.Multer.File | undefined,
  ): Promise<Product> {
    const category = dto.category ? normalizeCategory(dto.category) : null;
    if (dto.category && !category) {
      throw new BadRequestException('category inválida.');
    }

    let imageKey: string | null = null;
    let imageUrl: string | null = null;

    if (file) {
      const extension = IMAGE_EXTENSION_BY_MIME_TYPE[file.mimetype] ?? 'bin';
      const uploadedImage = await this.storageService.uploadFile({
        key: `products/${randomUUID()}.${extension}`,
        buffer: file.buffer,
        contentType: file.mimetype,
      });
      imageKey = uploadedImage.key;
      imageUrl = uploadedImage.url;
    }

    const product = this.productsRepository.create({
      name: dto.name,
      barcode: dto.barcode,
      category,
      price: dto.price,
      description: dto.description ?? null,
      imageUrl,
      imageKey,
    });

    return this.productsRepository.save(product);
  }
}
