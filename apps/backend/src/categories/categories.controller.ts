import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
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
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Sem login ou token expirado.' })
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

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Sem login ou token expirado.' })
  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove uma categoria de produto sem uso' })
  @ApiNoContentResponse({ description: 'Categoria removida com sucesso.' })
  @ApiNotFoundResponse({ description: 'Categoria não encontrada.' })
  @ApiConflictResponse({
    description: 'A categoria ainda é usada por um ou mais produtos.',
  })
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.categoriesService.remove(id);
  }
}
