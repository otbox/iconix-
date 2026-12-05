import { ApiProperty } from '@nestjs/swagger';
import type { Fiado } from '../entities/fiado.entity.js';
import { FIADO_STATUSES, type FiadoStatus } from '../fiado.types.js';

export class FiadoDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Dona Maria' })
  customerName!: string;

  @ApiProperty({ description: 'Valor devido em centavos', example: 4590 })
  amount!: number;

  @ApiProperty({ example: '2026-11-20', description: 'AAAA-MM-DD.' })
  dueDate!: string;

  @ApiProperty({ type: String, nullable: true })
  note!: string | null;

  @ApiProperty({ enum: FIADO_STATUSES })
  status!: FiadoStatus;

  @ApiProperty({ type: Date, nullable: true })
  paidAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty({
    description: 'Pendente e com a data prevista igual a hoje (dia da loja).',
  })
  dueToday!: boolean;

  @ApiProperty({
    description: 'Pendente e com a data prevista antes de hoje (dia da loja).',
  })
  overdue!: boolean;

  /** `today` é o dia da loja, AAAA-MM-DD. */
  static fromFiado(fiado: Fiado, today: string): FiadoDto {
    const pending = fiado.status === 'pending';
    return Object.assign(new FiadoDto(), {
      id: fiado.id,
      customerName: fiado.customerName,
      amount: fiado.amount,
      dueDate: fiado.dueDate,
      note: fiado.note,
      status: fiado.status,
      paidAt: fiado.paidAt,
      createdAt: fiado.createdAt,
      dueToday: pending && fiado.dueDate === today,
      overdue: pending && fiado.dueDate < today,
    });
  }
}
