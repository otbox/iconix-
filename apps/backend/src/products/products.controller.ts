import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnsupportedMediaTypeResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { Product } from './entities/product.entity.js';
import { productImageMulterOptions } from './multer-options.js';
import { ProductsService } from './products.service.js';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Sem login ou token expirado.' })
  @UseInterceptors(FileInterceptor('image', productImageMulterOptions))
  @ApiOperation({ summary: 'Cadastra um novo produto no ERP' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name', 'category', 'cashPrice', 'cardPrice', 'image'],
      properties: {
        name: { type: 'string', maxLength: 150 },
        category: {
          type: 'string',
          description:
            'Nome de uma categoria cadastrada (veja GET /api/v1/categories).',
        },
        cashPrice: {
          type: 'integer',
          description:
            'Preço à vista (Pix/dinheiro) em centavos (ex: 1990 = R$19,90)',
          example: 1990,
        },
        cardPrice: {
          type: 'integer',
          description: 'Preço no cartão em centavos (ex: 2090 = R$20,90)',
          example: 2090,
        },
        costPrice: {
          type: 'integer',
          description: 'Preço de custo em centavos (ex: 990 = R$9,90)',
          example: 990,
        },
        description: { type: 'string', maxLength: 2000 },
        barcode: {
          type: 'string',
          description:
            'Código de barras (EAN-8, UPC-A, EAN-13 ou GTIN-14), opcional.',
          example: '7891033481026',
        },
        image: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiCreatedResponse({ description: 'Produto cadastrado com sucesso.' })
  @ApiBadRequestResponse({ description: 'Payload inválido.' })
  @ApiConflictResponse({
    description: 'Outro produto já tem esse código de barras.',
  })
  @ApiUnsupportedMediaTypeResponse({
    description: 'Formato de imagem não suportado.',
  })
  @ApiPayloadTooLargeResponse({
    description: 'Imagem excede o tamanho máximo permitido.',
  })
  async create(
    @Body() dto: CreateProductDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<Product> {
    return this.productsService.create(dto, file);
  }

  @Get()
  @ApiOperation({ summary: 'Lista os produtos cadastrados no ERP' })
  @ApiOkResponse({ description: 'Lista de produtos.', type: [Product] })
  async findAll(): Promise<Product[]> {
    return this.productsService.findAll();
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Sem login ou token expirado.' })
  @ApiOperation({ summary: 'Remove um produto do ERP' })
  @ApiNoContentResponse({ description: 'Produto removido com sucesso.' })
  @ApiNotFoundResponse({ description: 'Produto não encontrado.' })
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.productsService.remove(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Sem login ou token expirado.' })
  @UseInterceptors(FileInterceptor('image', productImageMulterOptions))
  @ApiOperation({
    summary: 'Atualiza campos de um produto existente no ERP',
    description:
      'Atualiza somente os campos enviados no corpo da requisição; ' +
      'os demais permanecem inalterados. Também é usado para ativar ou ' +
      'desativar a visibilidade do produto no catálogo público, através ' +
      'do campo isActiveInCatalog.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string', maxLength: 150 },
        category: {
          type: 'string',
          description:
            'Nome de uma categoria cadastrada (veja GET /api/v1/categories).',
        },
        cashPrice: {
          type: 'integer',
          description:
            'Preço à vista (Pix/dinheiro) em centavos (ex: 1990 = R$19,90)',
          example: 1990,
        },
        cardPrice: {
          type: 'integer',
          description: 'Preço no cartão em centavos (ex: 2090 = R$20,90)',
          example: 2090,
        },
        costPrice: {
          type: 'integer',
          description: 'Preço de custo em centavos (ex: 990 = R$9,90)',
          example: 990,
        },
        stockQuantity: {
          type: 'integer',
          minimum: 0,
          description: 'Quantidade em estoque, em unidades',
          example: 12,
        },
        description: { type: 'string', maxLength: 2000 },
        barcode: {
          type: 'string',
          description:
            'Código de barras (EAN-8, UPC-A, EAN-13 ou GTIN-14). Envie vazio para apagar.',
          example: '7891033481026',
        },
        image: { type: 'string', format: 'binary' },
        isActiveInCatalog: {
          type: 'boolean',
          description:
            'Se o produto deve aparecer no catálogo público (envie "true" ou "false").',
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Produto atualizado com sucesso.',
    type: Product,
  })
  @ApiNotFoundResponse({ description: 'Produto não encontrado.' })
  @ApiBadRequestResponse({ description: 'Payload inválido.' })
  @ApiConflictResponse({
    description: 'Outro produto já tem esse código de barras.',
  })
  @ApiUnsupportedMediaTypeResponse({
    description: 'Formato de imagem não suportado.',
  })
  @ApiPayloadTooLargeResponse({
    description: 'Imagem excede o tamanho máximo permitido.',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<Product> {
    return this.productsService.update(id, dto, file);
  }
}
