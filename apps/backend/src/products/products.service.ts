import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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
    if (!file) {
      throw new BadRequestException('image é obrigatória.');
    }

    const category = normalizeCategory(dto.category);
    if (!category) {
      throw new BadRequestException('category inválida.');
    }

    const extension = IMAGE_EXTENSION_BY_MIME_TYPE[file.mimetype] ?? 'bin';
    const { key, url } = await this.storageService.uploadFile({
      key: `products/${randomUUID()}.${extension}`,
      buffer: file.buffer,
      contentType: file.mimetype,
    });

    const product = this.productsRepository.create({
      name: dto.name,
      category,
      price: dto.price,
      description: dto.description ?? null,
      imageUrl: url,
      imageKey: key,
    });

    return this.productsRepository.save(product);
  }

  async findAll(): Promise<Product[]> {
    return this.productsRepository.find();
  }

  async remove(id: string): Promise<void> {
    const product = await this.productsRepository.findOneBy({ id });
    if (!product) {
      throw new NotFoundException(`Produto ${id} não encontrado.`);
    }

    await this.productsRepository.delete(id);
    await this.storageService.deleteFile(product.imageKey);
  }
}
