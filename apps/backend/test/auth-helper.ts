import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { App } from 'supertest/types';
import type { Repository } from 'typeorm';
import { ADMIN_ROLE } from '../src/auth/auth.constants.js';
import { User } from '../src/auth/entities/user.entity.js';
import { hashPassword } from '../src/auth/password-hasher.js';

export interface TestUser {
  id: string;
  email: string;
  password: string;
}

// Cada arquivo de teste cria o próprio usuário, com e-mail e senha
// sorteados: os arquivos rodam em paralelo no mesmo banco.
export async function createTestUser(
  moduleFixture: TestingModule,
): Promise<TestUser> {
  const usersRepository = moduleFixture.get<Repository<User>>(
    getRepositoryToken(User),
  );
  const email = `e2e-${randomUUID()}@iconix.test`;
  const password = randomUUID();
  const user = await usersRepository.save(
    usersRepository.create({
      name: 'Teste e2e',
      email,
      passwordHash: await hashPassword(password),
      role: ADMIN_ROLE,
    }),
  );
  return { id: user.id, email, password };
}

// Os refresh tokens do usuário saem junto (ON DELETE CASCADE).
export async function deleteTestUser(
  moduleFixture: TestingModule,
  user: TestUser,
): Promise<void> {
  const usersRepository = moduleFixture.get<Repository<User>>(
    getRepositoryToken(User),
  );
  await usersRepository.delete(user.id);
}

/** Faz login e devolve o valor do header Authorization. */
export async function loginAs(
  app: INestApplication<App>,
  user: TestUser,
): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email: user.email, password: user.password })
    .expect(200);
  return `Bearer ${response.body.accessToken}`;
}
