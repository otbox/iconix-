import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CategoriesService } from './categories.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { Category } from './entities/category.entity.js';

@ApiTags('categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'Lista as categorias de produto cadastradas' })
  @ApiOkResponse({ description: 'Lista de categorias.', type: [Category] })
  async findAll(): Promise<Category[]> {
    return this.categoriesService.findAll();
  }

  @Post()
  @ApiOperation({ summary: 'Cadastra uma nova categoria de produto' })
  @ApiCreatedResponse({
    description: 'Categoria cadastrada com sucesso.',
    type: Category,
  })
  @ApiConflictResponse({
    description: 'Já existe uma categoria com esse nome (mesma grafia).',
  })
  async create(@Body() dto: CreateCategoryDto): Promise<Category> {
    return this.categoriesService.create(dto.name);
  }
}
