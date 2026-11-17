import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import {
  MOST_SEARCHED_DEFAULT_LIMIT,
  MostSearchedQueryDto,
} from './most-searched-query.dto.js';
import { RecordCatalogSearchDto } from './record-catalog-search.dto.js';

describe('RecordCatalogSearchDto', () => {
  async function errorsFor(body: object) {
    return validate(plainToInstance(RecordCatalogSearchDto, body));
  }

  it('aceita um termo de até 100 caracteres', async () => {
    expect(await errorsFor({ term: 'relógio' })).toHaveLength(0);
    expect(await errorsFor({ term: 'a'.repeat(100) })).toHaveLength(0);
  });

  it.each([
    ['vazio', { term: '' }],
    ['ausente', {}],
    ['com mais de 100 caracteres', { term: 'a'.repeat(101) }],
    ['que não é texto', { term: 42 }],
  ])('recusa o termo %s', async (_, body) => {
    expect(await errorsFor(body)).not.toHaveLength(0);
  });
});

describe('MostSearchedQueryDto', () => {
  function toDto(query: object) {
    return plainToInstance(MostSearchedQueryDto, query);
  }

  it(`usa ${MOST_SEARCHED_DEFAULT_LIMIT} quando o limit não vem`, async () => {
    const dto = toDto({});

    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(MOST_SEARCHED_DEFAULT_LIMIT);
  });

  it('converte o limit da query string em número', async () => {
    const dto = toDto({ limit: '2' });

    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(2);
  });

  it.each(['0', '11', '2.5', 'abc'])('recusa limit=%s', async (limit) => {
    expect(await validate(toDto({ limit }))).not.toHaveLength(0);
  });
});
