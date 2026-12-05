import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateSupplierDto } from './dto/create-supplier.dto.js';
import { UpdateSupplierDto } from './dto/update-supplier.dto.js';
import { Supplier } from './entities/supplier.entity.js';
import { SuppliersService } from './suppliers.service.js';

// Só o ERP usa os fornecedores (telefone incluso): tudo exige login.
@ApiTags('suppliers')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Sem login ou token expirado.' })
@UseGuards(JwtAuthGuard)
@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  @Get()
  @ApiOperation({ summary: 'Lista os fornecedores, em ordem alfabética' })
  @ApiOkResponse({ description: 'Lista de fornecedores.', type: [Supplier] })
  findAll(): Promise<Supplier[]> {
    return this.suppliersService.findAll();
  }

  @Post()
  @ApiOperation({
    summary: 'Cadastra um fornecedor (nome e telefone opcional)',
  })
  @ApiCreatedResponse({ description: 'Fornecedor cadastrado.', type: Supplier })
  @ApiBadRequestResponse({ description: 'Nome vazio ou telefone inválido.' })
  create(@Body() dto: CreateSupplierDto): Promise<Supplier> {
    return this.suppliersService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Altera o nome ou o telefone do fornecedor' })
  @ApiOkResponse({ description: 'Fornecedor alterado.', type: Supplier })
  @ApiBadRequestResponse({ description: 'Nome vazio ou telefone inválido.' })
  @ApiNotFoundResponse({ description: 'Fornecedor não encontrado.' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSupplierDto,
  ): Promise<Supplier> {
    return this.suppliersService.update(id, dto);
  }
}
