import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Operator } from './entities/operator.entity.js';
import { OperatorsService } from './operators.service.js';

@ApiTags('operators')
@Controller('operators')
export class OperatorsController {
  constructor(private readonly operatorsService: OperatorsService) {}

  // Leitura aberta, como o GET /products: o PDV não tem login e guarda a
  // lista para escolher o operador mesmo sem internet.
  @Get()
  @ApiOperation({ summary: 'Lista os operadores ativos do caixa' })
  @ApiOkResponse({
    description: 'Operadores ativos, em ordem alfabética.',
    type: [Operator],
  })
  findActive(): Promise<Operator[]> {
    return this.operatorsService.findActive();
  }
}
