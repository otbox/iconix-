import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CreateSupplierDto } from './dto/create-supplier.dto.js';
import { UpdateSupplierDto } from './dto/update-supplier.dto.js';
import { Supplier } from './entities/supplier.entity.js';
import { SuppliersService } from './suppliers.service.js';

const SUPPLIER_ID = '22222222-2222-4222-8222-222222222222';

// Os erros que o ValidationPipe daria, sem subir a aplicação.
async function validationErrors(
  dtoClass: typeof CreateSupplierDto | typeof UpdateSupplierDto,
  body: object,
): Promise<string[]> {
  const errors = await validate(plainToInstance(dtoClass, body));
  return errors.map((error) => error.property);
}

describe('SuppliersService', () => {
  let service: SuppliersService;
  let rows: Map<string, Supplier>;
  let repository: {
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
    findBy: ReturnType<typeof vi.fn>;
    findOneBy: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    rows = new Map();
    repository = {
      create: vi.fn((data) => data),
      save: vi.fn(async (data) => {
        const row = { id: data.id ?? SUPPLIER_ID, ...data } as Supplier;
        rows.set(row.id, row);
        return row;
      }),
      find: vi.fn(async () => [...rows.values()]),
      findBy: vi.fn(async () => [...rows.values()]),
      findOneBy: vi.fn(async ({ id }) => rows.get(id) ?? null),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        SuppliersService,
        { provide: getRepositoryToken(Supplier), useValue: repository },
      ],
    }).compile();
    service = moduleRef.get(SuppliersService);
  });

  it('cadastra o fornecedor sem telefone, que aparece na lista', async () => {
    await service.create({ name: 'Distrib. Elétrica' });

    const list = await service.findAll();
    expect(list).toEqual([
      expect.objectContaining({ name: 'Distrib. Elétrica', phone: null }),
    ]);
    expect(repository.find).toHaveBeenCalledWith({ order: { name: 'ASC' } });
  });

  it('cadastra com telefone e altera só o que vier no PATCH', async () => {
    await service.create({ name: 'Atacado Sul', phone: '(27) 99999-0000' });

    const updated = await service.update(SUPPLIER_ID, {
      name: 'Atacado Sul ES',
    });

    expect(updated).toMatchObject({
      name: 'Atacado Sul ES',
      phone: '(27) 99999-0000',
    });
  });

  it('PATCH com phone null apaga o telefone', async () => {
    await service.create({ name: 'Atacado Sul', phone: '(27) 99999-0000' });

    const updated = await service.update(SUPPLIER_ID, { phone: null });

    expect(updated.phone).toBeNull();
  });

  it('PATCH de fornecedor inexistente dá 404', async () => {
    await expect(
      service.update(SUPPLIER_ID, { name: 'X' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('ligar a um fornecedor inexistente dá 400', async () => {
    await expect(service.findForLink(SUPPLIER_ID)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('findByIds sem ids não consulta o banco', async () => {
    expect(await service.findByIds([])).toEqual(new Map());
    expect(repository.findBy).not.toHaveBeenCalled();
  });

  describe('validação do corpo', () => {
    it('nome vazio ou só com espaços é recusado (400)', async () => {
      expect(await validationErrors(CreateSupplierDto, { name: '' })).toEqual([
        'name',
      ]);
      expect(
        await validationErrors(CreateSupplierDto, { name: '   ' }),
      ).toEqual(['name']);
      expect(await validationErrors(UpdateSupplierDto, { name: ' ' })).toEqual([
        'name',
      ]);
    });

    it('telefone vazio vira "sem telefone"; telefone com letras é recusado', async () => {
      const dto = plainToInstance(CreateSupplierDto, {
        name: ' Distrib.   Elétrica ',
        phone: '',
      });
      expect(await validate(dto)).toEqual([]);
      expect(dto).toMatchObject({ name: 'Distrib. Elétrica', phone: null });

      expect(
        await validationErrors(CreateSupplierDto, {
          name: 'Distrib.',
          phone: 'liga pra mim',
        }),
      ).toEqual(['phone']);
    });
  });
});
