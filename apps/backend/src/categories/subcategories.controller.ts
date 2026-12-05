import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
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
import { SubcategoryNameDto } from './dto/subcategory-name.dto.js';
import { Subcategory } from './entities/subcategory.entity.js';
import { SubcategoriesService } from './subcategories.service.js';

// A leitura vem junto com as categorias, no GET /categories. Aqui ficam só
// as escritas, todas com login.
@ApiTags('categories')
@Controller('categories/:categoryId/subcategories')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Sem login ou token expirado.' })
export class SubcategoriesController {
  constructor(private readonly subcategoriesService: SubcategoriesService) {}

  @Post()
  @ApiOperation({ summary: 'Cadastra uma subcategoria dentro da categoria' })
  @ApiCreatedResponse({
    description: 'Subcategoria cadastrada.',
    type: Subcategory,
  })
  @ApiBadRequestResponse({ description: 'Nome ausente ou longo demais.' })
  @ApiNotFoundResponse({ description: 'Categoria não encontrada.' })
  @ApiConflictResponse({
    description:
      'Já existe uma subcategoria com esse nome (mesma grafia) nesta categoria.',
  })
  async create(
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
    @Body() dto: SubcategoryNameDto,
  ): Promise<Subcategory> {
    return this.subcategoriesService.create(categoryId, dto.name);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Renomeia uma subcategoria' })
  @ApiOkResponse({ description: 'Subcategoria renomeada.', type: Subcategory })
  @ApiBadRequestResponse({ description: 'Nome ausente ou longo demais.' })
  @ApiNotFoundResponse({
    description: 'Subcategoria não encontrada nesta categoria.',
  })
  @ApiConflictResponse({
    description: 'Já existe outra subcategoria com esse nome nesta categoria.',
  })
  async rename(
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubcategoryNameDto,
  ): Promise<Subcategory> {
    return this.subcategoriesService.rename(categoryId, id, dto.name);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove uma subcategoria sem uso' })
  @ApiNoContentResponse({ description: 'Subcategoria removida.' })
  @ApiNotFoundResponse({
    description: 'Subcategoria não encontrada nesta categoria.',
  })
  @ApiConflictResponse({
    description: 'A subcategoria ainda é usada por um ou mais produtos.',
  })
  async remove(
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.subcategoriesService.remove(categoryId, id);
  }
}
