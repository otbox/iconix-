import { randomUUID } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { configureApp } from '../src/app.config.js';
import { AppModule } from '../src/app.module.js';
import {
  createTestUser,
  deleteTestUser,
  loginAs,
  type TestUser,
} from './auth-helper.js';

// "iconix_refresh=<valor>", pronto para mandar de volta no header Cookie.
function readRefreshCookie(response: request.Response): string {
  const cookies = ([] as string[]).concat(response.headers['set-cookie'] ?? []);
  const cookie = cookies.find((value) => value.startsWith('iconix_refresh='));
  if (!cookie) throw new Error('A resposta não gravou o cookie de refresh.');
  return cookie.split(';')[0];
}

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;
  let user: TestUser;

  beforeAll(async () => {
    moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    user = await createTestUser(moduleFixture);
  });

  afterAll(async () => {
    await deleteTestUser(moduleFixture, user);
    await app.close();
  });

  function login() {
    return request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: user.password });
  }

  describe('login', () => {
    it('devolve o access token e grava o refresh num cookie httpOnly (200)', async () => {
      const response = await login().expect(200);

      expect(response.body).toEqual({
        accessToken: expect.any(String),
        user: { name: 'Teste e2e', role: 'Administrador' },
      });
      const [cookie] = ([] as string[]).concat(response.headers['set-cookie']);
      expect(cookie).toMatch(/^iconix_refresh=/);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Strict');
      expect(cookie).toContain('Path=/api/v1/auth');
    });

    it('aceita o e-mail com outra caixa', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: user.email.toUpperCase(), password: user.password })
        .expect(200);
    });

    it('recusa a senha errada (401), sem gravar cookie', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: user.email, password: 'errada' })
        .expect(401);

      expect(response.body.message).toBe('E-mail ou senha incorretos.');
      expect(response.headers['set-cookie']).toBeUndefined();
    });

    it('recusa e-mail desconhecido com a mesma mensagem (401)', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: `${randomUUID()}@iconix.test`, password: user.password })
        .expect(401);

      expect(response.body.message).toBe('E-mail ou senha incorretos.');
    });

    it('recusa payload inválido (400)', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'sem-arroba' })
        .expect(400);
    });
  });

  describe('GET /me', () => {
    it('sem token responde 401', async () => {
      await request(app.getHttpServer()).get('/api/v1/me').expect(401);
    });

    it('com token adulterado responde 401', async () => {
      const authorization = await loginAs(app, user);

      await request(app.getHttpServer())
        .get('/api/v1/me')
        .set('Authorization', `${authorization}x`)
        .expect(401);
    });

    it('com o token do login devolve nome e perfil (200)', async () => {
      const authorization = await loginAs(app, user);

      const response = await request(app.getHttpServer())
        .get('/api/v1/me')
        .set('Authorization', authorization)
        .expect(200);

      expect(response.body).toEqual({
        name: 'Teste e2e',
        role: 'Administrador',
      });
    });
  });

  describe('refresh', () => {
    it('troca o cookie por um novo e devolve um access token que funciona', async () => {
      const firstCookie = readRefreshCookie(await login().expect(200));

      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', firstCookie)
        .expect(200);

      expect(readRefreshCookie(response)).not.toBe(firstCookie);
      expect(response.body.user).toEqual({
        name: 'Teste e2e',
        role: 'Administrador',
      });
      await request(app.getHttpServer())
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${response.body.accessToken}`)
        .expect(200);
    });

    function refreshWith(cookie: string) {
      return request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie);
    }

    it('duas abas renovando juntas com o mesmo cookie: as duas seguem logadas', async () => {
      const cookie = readRefreshCookie(await login().expect(200));

      const [tabA, tabB] = await Promise.all([
        refreshWith(cookie),
        refreshWith(cookie),
      ]);

      expect([tabA.status, tabB.status]).toEqual([200, 200]);
      await refreshWith(readRefreshCookie(tabA)).expect(200);
      await refreshWith(readRefreshCookie(tabB)).expect(200);
    });

    it('um cookie trocado há poucos segundos ainda vale, sem derrubar a sessão nova', async () => {
      const firstCookie = readRefreshCookie(await login().expect(200));
      const secondCookie = readRefreshCookie(
        await refreshWith(firstCookie).expect(200),
      );

      await refreshWith(firstCookie).expect(200);
      await refreshWith(secondCookie).expect(200);
    });

    it('um cookie trocado há mais de 10 s não vale e derruba todas as sessões', async () => {
      const firstCookie = readRefreshCookie(await login().expect(200));
      const secondCookie = readRefreshCookie(
        await refreshWith(firstCookie).expect(200),
      );

      vi.useFakeTimers({ toFake: ['Date'] });
      try {
        vi.setSystemTime(Date.now() + 11_000);
        await refreshWith(firstCookie).expect(401);
        await refreshWith(secondCookie).expect(401);
      } finally {
        vi.useRealTimers();
      }
    });

    it('depois do logout, o cookie anterior não ganha a tolerância', async () => {
      const firstCookie = readRefreshCookie(await login().expect(200));
      const secondCookie = readRefreshCookie(
        await refreshWith(firstCookie).expect(200),
      );
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Cookie', secondCookie)
        .expect(204);

      await refreshWith(firstCookie).expect(401);
    });

    it('sem cookie responde 401 e apaga o cookie', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .expect(401);

      const [cookie] = ([] as string[]).concat(response.headers['set-cookie']);
      expect(cookie).toMatch(/^iconix_refresh=;/);
    });
  });

  describe('logout', () => {
    it('encerra a sessão: o refresh seguinte responde 401 (204)', async () => {
      const cookie = readRefreshCookie(await login().expect(200));

      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Cookie', cookie)
        .expect(204);

      expect(
        ([] as string[]).concat(response.headers['set-cookie'])[0],
      ).toMatch(/^iconix_refresh=;.*Path=\/api\/v1\/auth;/);
      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookie)
        .expect(401);
    });

    it('sem cookie também responde 204', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .expect(204);
    });
  });

  describe('rotas protegidas', () => {
    const someId = randomUUID();

    it.each([
      ['POST', '/api/v1/products'],
      ['PATCH', `/api/v1/products/${someId}`],
      ['DELETE', `/api/v1/products/${someId}`],
      ['POST', '/api/v1/categories'],
    ])('%s %s sem login responde 401', async (method, path) => {
      const server = request(app.getHttpServer());
      const call =
        method === 'POST'
          ? server.post(path)
          : method === 'PATCH'
            ? server.patch(path)
            : server.delete(path);

      await call.expect(401);
    });

    it.each([
      '/api/v1/products',
      '/api/v1/categories',
      '/api/v1/catalog/products',
    ])('GET %s continua aberto para o PDV e o catálogo', async (path) => {
      await request(app.getHttpServer()).get(path).expect(200);
    });
  });
});

// No deploy, o navegador chama /backend/api/v1/auth/*: o Path do cookie, na
// gravação e na limpeza, precisa vir de REFRESH_COOKIE_PATH.
describe('Auth com REFRESH_COOKIE_PATH (e2e)', () => {
  const deployPath = '/backend/api/v1/auth';
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;
  let user: TestUser;

  beforeAll(async () => {
    vi.stubEnv('REFRESH_COOKIE_PATH', deployPath);
    moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    user = await createTestUser(moduleFixture);
  });

  afterAll(async () => {
    await deleteTestUser(moduleFixture, user);
    await app.close();
    vi.unstubAllEnvs();
  });

  it('grava o cookie no login e apaga no logout com o Path configurado', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: user.password })
      .expect(200);
    const [setCookie] = ([] as string[]).concat(
      loginResponse.headers['set-cookie'],
    );
    expect(setCookie).toContain(`Path=${deployPath};`);

    const logoutResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', readRefreshCookie(loginResponse))
      .expect(204);
    const [cleared] = ([] as string[]).concat(
      logoutResponse.headers['set-cookie'],
    );
    expect(cleared).toMatch(/^iconix_refresh=;/);
    expect(cleared).toContain(`Path=${deployPath};`);
  });
});
