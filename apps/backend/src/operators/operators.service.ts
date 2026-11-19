import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DEFAULT_OPERATORS } from './default-operators.constant.js';
import { Operator } from './entities/operator.entity.js';

@Injectable()
export class OperatorsService implements OnModuleInit {
  constructor(
    @InjectRepository(Operator)
    private readonly operatorsRepository: Repository<Operator>,
  ) {}

  // Só com a tabela vazia: renomear ou desativar um operador no banco não é
  // desfeito no próximo boot.
  async onModuleInit(): Promise<void> {
    const count = await this.operatorsRepository.count();
    if (count > 0) return;

    await this.operatorsRepository.save(
      DEFAULT_OPERATORS.map((name) =>
        this.operatorsRepository.create({ name }),
      ),
    );
  }

  /** Operadores que aparecem na lista do PDV, em ordem alfabética. */
  findActive(): Promise<Operator[]> {
    return this.operatorsRepository.find({
      where: { active: true },
      order: { name: 'ASC' },
    });
  }
}
