import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { CreateSupplierDto } from './dto/create-supplier.dto.js';
import { UpdateSupplierDto } from './dto/update-supplier.dto.js';
import { Supplier } from './entities/supplier.entity.js';

export const UNKNOWN_SUPPLIER_MESSAGE = 'supplierId inválido.';

@Injectable()
export class SuppliersService {
  constructor(
    @InjectRepository(Supplier)
    private readonly suppliersRepository: Repository<Supplier>,
  ) {}

  /** Todos os fornecedores, em ordem alfabética. */
  async findAll(): Promise<Supplier[]> {
    return this.suppliersRepository.find({ order: { name: 'ASC' } });
  }

  async create(dto: CreateSupplierDto): Promise<Supplier> {
    return this.suppliersRepository.save(
      this.suppliersRepository.create({
        name: dto.name,
        phone: dto.phone ?? null,
      }),
    );
  }

  async update(id: string, dto: UpdateSupplierDto): Promise<Supplier> {
    const supplier = await this.suppliersRepository.findOneBy({ id });
    if (!supplier) {
      throw new NotFoundException('Fornecedor não encontrado.');
    }
    if (dto.name !== undefined) supplier.name = dto.name;
    if (dto.phone !== undefined) supplier.phone = dto.phone;
    return this.suppliersRepository.save(supplier);
  }

  /**
   * O fornecedor do id, para ligar a um produto ou a uma entrada. Id que não
   * existe é erro de quem chamou (400), não "não encontrado": o recurso da
   * rota é o produto ou a movimentação.
   */
  async findForLink(id: string): Promise<Supplier> {
    const supplier = await this.suppliersRepository.findOneBy({ id });
    if (!supplier) {
      throw new BadRequestException(UNKNOWN_SUPPLIER_MESSAGE);
    }
    return supplier;
  }

  /** Os fornecedores dos ids dados, pelo id (os que não existem ficam fora). */
  async findByIds(ids: readonly string[]): Promise<Map<string, Supplier>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const suppliers = await this.suppliersRepository.findBy({
      id: In(unique),
    });
    return new Map(suppliers.map((supplier) => [supplier.id, supplier]));
  }
}
