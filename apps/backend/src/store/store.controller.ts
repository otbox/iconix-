import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { StoreDto } from './dto/store.dto.js';
import { UpdateStoreDto } from './dto/update-store.dto.js';
import { StoreService } from './store.service.js';

@ApiTags('store')
@Controller('store')
export class StoreController {
  constructor(private readonly storeService: StoreService) {}

  // Aberta: o catálogo público ainda não tem login.
  @Get()
  @ApiOperation({
    summary:
      'Dados da loja para o catálogo, com "aberta agora" e o horário de hoje (São Paulo)',
  })
  @ApiOkResponse({ description: 'Dados da loja.', type: StoreDto })
  async getStore(): Promise<StoreDto> {
    return this.storeService.getStore();
  }

  @Patch()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Sem login ou token expirado.' })
  @ApiOperation({
    summary:
      'Altera os dados da loja; só os campos enviados mudam (null esconde o bloco no catálogo)',
  })
  @ApiOkResponse({ description: 'Dados atualizados.', type: StoreDto })
  @ApiBadRequestResponse({
    description:
      'Campo desconhecido, texto vazio ou longo demais, horário fora do formato HH:MM, fechamento antes da abertura ou dia repetido.',
  })
  async update(@Body() dto: UpdateStoreDto): Promise<StoreDto> {
    return this.storeService.update(dto);
  }
}
