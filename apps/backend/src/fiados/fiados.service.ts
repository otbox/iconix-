import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type FindOptionsWhere, LessThan, Repository } from 'typeorm';
import { storeDateKey } from '../stock/store-date.util.js';
import type { CreateFiadoDto } from './dto/create-fiado.dto.js';
import { FiadoDto } from './dto/fiado-response.dto.js';
import { Fiado } from './entities/fiado.entity.js';
import type { FiadoFilter } from './fiado.types.js';

@Injectable()
export class FiadosService {
  constructor(
    @InjectRepository(Fiado)
    private readonly fiadosRepository: Repository<Fiado>,
  ) {}

  // "Hoje" é o dia da loja (São Paulo), não o do servidor em UTC: às 22h o
  // fiado que vence amanhã ainda não pode aparecer como "vence hoje".
  async findAll(filter?: FiadoFilter): Promise<FiadoDto[]> {
    const today = storeDateKey(new Date());
    const fiados = await this.fiadosRepository.find({
      where: whereFor(filter, today),
      // Quem vence primeiro aparece primeiro; no mesmo dia, o mais antigo.
      order: { dueDate: 'ASC', createdAt: 'ASC' },
    });
    return fiados.map((fiado) => FiadoDto.fromFiado(fiado, today));
  }

  async create(dto: CreateFiadoDto): Promise<FiadoDto> {
    const fiado = await this.fiadosRepository.save(
      this.fiadosRepository.create({
        customerName: dto.customerName,
        amount: dto.amount,
        dueDate: dto.dueDate,
        note: dto.note || null,
        status: 'pending',
        paidAt: null,
      }),
    );
    return FiadoDto.fromFiado(fiado, storeDateKey(new Date()));
  }

  // Pagar de novo um fiado já pago não muda nada: o clique repetido (ou a
  // resposta perdida) não troca a data do pagamento.
  async markAsPaid(id: string): Promise<FiadoDto> {
    const fiado = await this.fiadosRepository.findOneBy({ id });
    if (!fiado) {
      throw new NotFoundException('Fiado não encontrado.');
    }

    if (fiado.status !== 'paid') {
      fiado.status = 'paid';
      fiado.paidAt = new Date();
      await this.fiadosRepository.save(fiado);
    }
    return FiadoDto.fromFiado(fiado, storeDateKey(new Date()));
  }
}

function whereFor(
  filter: FiadoFilter | undefined,
  today: string,
): FindOptionsWhere<Fiado> {
  switch (filter) {
    case 'pending':
      return { status: 'pending' };
    case 'dueToday':
      return { status: 'pending', dueDate: today };
    case 'overdue':
      return { status: 'pending', dueDate: LessThan(today) };
    case 'paid':
      return { status: 'paid' };
    default:
      return {};
  }
}
