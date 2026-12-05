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
  Query,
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
import { ProductFilterQueryDto } from './dto/product-filter-query.dto.js';
import { ProductResponseDto } from './dto/product-response.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { productImageMulterOptions } from './multer-options.js';
import { StockSettingsService } from '../stock/stock-settings.service.js';
import { ProductsService } from './products.service.js';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly stockSettings: StockSettingsService,
  ) {}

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
      required: ['name', 'category', 'basePrice', 'image'],
      properties: {
        name: { type: 'string', maxLength: 150 },
        category: {
          type: 'string',
          description:
            'Nome de uma categoria cadastrada (veja GET /api/v1/categories).',
        },
        subcategoryId: {
          type: 'string',
          format: 'uuid',
          description:
            'Subcategoria da mesma categoria, opcional. Vazio: sem subcategoria.',
        },
        basePrice: {
          type: 'integer',
          description:
            'Preço base (sem desconto, o do cartão) em centavos (ex: 2090 = R$20,90)',
          example: 2090,
        },
        pixDiscountPercent: {
          type: 'number',
          description:
            'Desconto do Pix sobre o preço base, em % com até 2 casas (ex: 5 = 5%).',
          example: 5,
          minimum: 0,
          maximum: 99.99,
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
        supplierId: {
          type: 'string',
          format: 'uuid',
          description:
            'Fornecedor do produto (veja GET /api/v1/suppliers). Envie vazio para tirar.',
        },
        image: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'Produto cadastrado com sucesso.',
    type: ProductResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Payload inválido ou supplierId de fornecedor inexistente.',
  })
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
  ): Promise<ProductResponseDto> {
    const [created] = await this.productsService.toResponses(
      [await this.productsService.create(dto, file)],
      await this.stockSettings.getDefaultMinStock(),
    );
    return created;
  }

  @Get()
  @ApiOperation({
    summary:
      'Lista os produtos cadastrados no ERP, com filtro opcional por categoria e subcategoria',
  })
  @ApiOkResponse({
    description: 'Lista de produtos.',
    type: [ProductResponseDto],
  })
  @ApiBadRequestResponse({ description: 'subcategoryId não é um UUID.' })
  async findAll(
    @Query() filter: ProductFilterQueryDto,
  ): Promise<ProductResponseDto[]> {
    const [products, defaultMinStock] = await Promise.all([
      this.productsService.findAll(filter),
      this.stockSettings.getDefaultMinStock(),
    ]);
    return this.productsService.toResponses(products, defaultMinStock);
  }

  // Antes das rotas com :id. Aberta como o GET /products: o PDV, sem login,
  // também lê pelo código.
  @Get('by-code/:code')
  @ApiOperation({
    summary: 'Busca o produto pelo código de barras ou pelo código interno',
    description:
      'A leitura do leitor na entrada de estoque (#308). Primeiro o código de ' +
      'barras exato, depois o código interno (com ou sem "#", em qualquer caixa).',
  })
  @ApiOkResponse({
    description: 'Produto do código.',
    type: ProductResponseDto,
  })
  @ApiNotFoundResponse({
    description:
      'Nenhum produto com esse código ("Nenhum produto com o código X.").',
  })
  async findByCode(@Param('code') code: string): Promise<ProductResponseDto> {
    const [product] = await this.productsService.toResponses(
      [await this.productsService.findByCode(code)],
      await this.stockSettings.getDefaultMinStock(),
    );
    return product;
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
        subcategoryId: {
          type: 'string',
          format: 'uuid',
          description:
            'Subcategoria da mesma categoria. Vazio tira a subcategoria; trocar só a categoria também tira.',
        },
        basePrice: {
          type: 'integer',
          description:
            'Preço base (sem desconto, o do cartão) em centavos (ex: 2090 = R$20,90)',
          example: 2090,
        },
        pixDiscountPercent: {
          type: 'number',
          description:
            'Desconto do Pix sobre o preço base, em % com até 2 casas (ex: 5 = 5%).',
          example: 5,
          minimum: 0,
          maximum: 99.99,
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
        supplierId: {
          type: 'string',
          format: 'uuid',
          description:
            'Fornecedor do produto (veja GET /api/v1/suppliers). Envie vazio para tirar.',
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
    type: ProductResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Produto não encontrado.' })
  @ApiBadRequestResponse({
    description: 'Payload inválido ou supplierId de fornecedor inexistente.',
  })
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
  ): Promise<ProductResponseDto> {
    const [updated] = await this.productsService.toResponses(
      [await this.productsService.update(id, dto, file)],
      await this.stockSettings.getDefaultMinStock(),
    );
    return updated;
  }
}
