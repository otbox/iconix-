import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Operator } from './entities/operator.entity.js';
import { OperatorsService } from './operators.service.js';

describe('OperatorsService', () => {
  let service: OperatorsService;
  let repository: {
    count: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    repository = {
      count: vi.fn(async () => 0),
      create: vi.fn((values: Partial<Operator>) => ({ ...values })),
      save: vi.fn(async (values: unknown) => values),
      find: vi.fn(async () => []),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        OperatorsService,
        { provide: getRepositoryToken(Operator), useValue: repository },
      ],
    }).compile();
    service = moduleRef.get(OperatorsService);
  });

  it('cria Sergio e Esposa do Sergio quando a tabela está vazia', async () => {
    await service.onModuleInit();

    expect(repository.save).toHaveBeenCalledWith([
      { name: 'Sergio' },
      { name: 'Esposa do Sergio' },
    ]);
  });

  it('não mexe nos operadores que já existem', async () => {
    repository.count.mockResolvedValueOnce(2);

    await service.onModuleInit();

    expect(repository.save).not.toHaveBeenCalled();
  });

  it('lista só os ativos, em ordem alfabética', async () => {
    await service.findActive();

    expect(repository.find).toHaveBeenCalledWith({
      where: { active: true },
      order: { name: 'ASC' },
    });
  });
});
