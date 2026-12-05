import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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
import { CreateFiadoDto } from './dto/create-fiado.dto.js';
import { FiadoDto } from './dto/fiado-response.dto.js';
import { FindFiadosQueryDto } from './dto/find-fiados-query.dto.js';
import { FiadosService } from './fiados.service.js';

@ApiTags('fiados')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Sem login ou token expirado.' })
@UseGuards(JwtAuthGuard)
@Controller('fiados')
export class FiadosController {
  constructor(private readonly fiadosService: FiadosService) {}

  @Get()
  @ApiOperation({
    summary: 'Fiados anotados, pela data prevista (quem vence primeiro)',
    description:
      'Com filter, só os pendentes, os que vencem hoje, os atrasados ou os pagos. "Hoje" é o dia da loja, no fuso de São Paulo.',
  })
  @ApiOkResponse({ description: 'Lista de fiados.', type: [FiadoDto] })
  @ApiBadRequestResponse({ description: 'Filtro desconhecido.' })
  findAll(@Query() query: FindFiadosQueryDto): Promise<FiadoDto[]> {
    return this.fiadosService.findAll(query.filter);
  }

  @Post()
  @ApiOperation({ summary: 'Anota um fiado; ele entra como pendente' })
  @ApiCreatedResponse({ description: 'Fiado anotado.', type: FiadoDto })
  @ApiBadRequestResponse({
    description: 'Nome vazio, valor menor ou igual a zero ou data inválida.',
  })
  create(@Body() dto: CreateFiadoDto): Promise<FiadoDto> {
    return this.fiadosService.create(dto);
  }

  @Patch(':id/pago')
  @ApiOperation({
    summary: 'Marca o fiado como pago',
    description:
      'Grava a data do pagamento. Um fiado já pago volta como está, sem trocar a data.',
  })
  @ApiOkResponse({ description: 'Fiado pago.', type: FiadoDto })
  @ApiBadRequestResponse({ description: 'id não é UUID.' })
  @ApiNotFoundResponse({ description: 'Fiado não encontrado.' })
  markAsPaid(@Param('id', ParseUUIDPipe) id: string): Promise<FiadoDto> {
    return this.fiadosService.markAsPaid(id);
  }
}
