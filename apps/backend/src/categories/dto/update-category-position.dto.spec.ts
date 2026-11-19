import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { UpdateCategoryPositionDto } from './update-category-position.dto.js';

async function errorsFor(body: object) {
  return validate(plainToInstance(UpdateCategoryPositionDto, body));
}

describe('UpdateCategoryPositionDto', () => {
  it.each([0, 1, 42])('aceita a posição inteira %s', async (position) => {
    expect(await errorsFor({ position })).toHaveLength(0);
  });

  it('aceita null para tirar a posição', async () => {
    expect(await errorsFor({ position: null })).toHaveLength(0);
  });

  it.each([
    ['negativa', -1],
    ['fracionada', 1.5],
    ['em texto', '2'],
  ])('recusa posição %s', async (_, position) => {
    expect(await errorsFor({ position })).not.toHaveLength(0);
  });

  it('recusa o corpo sem posição', async () => {
    expect(await errorsFor({})).not.toHaveLength(0);
  });
});
