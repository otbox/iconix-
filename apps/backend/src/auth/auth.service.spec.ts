import { createHash, randomUUID } from 'node:crypto';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { IsNull } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { User } from './entities/user.entity.js';
import { hashPassword, verifyPassword } from './password-hasher.js';

const JWT_TEST_KEY = randomUUID();
const ADMIN_PASSWORD = randomUUID();

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

describe('AuthService', () => {
  let service: AuthService;
  let jwtService: JwtService;
  let env: Record<string, string | undefined>;
  let usersRepository: {
    count: ReturnType<typeof vi.fn>;
    findOneBy: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let refreshTokensRepository: {
    findOne: ReturnType<typeof vi.fn>;
    findOneBy: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let sergio: User;

  beforeEach(async () => {
    env = {
      ERP_ADMIN_NAME: 'Sergio',
      ERP_ADMIN_EMAIL: '  Sergio@LojaES.com.br ',
      ERP_ADMIN_PASSWORD: ADMIN_PASSWORD,
    };
    sergio = {
      id: 'user-1',
      name: 'Sergio',
      email: 'sergio@lojaes.com.br',
      passwordHash: await hashPassword(ADMIN_PASSWORD),
      role: 'Administrador',
      createdAt: new Date(),
    };
    usersRepository = {
      count: vi.fn(async () => 0),
      findOneBy: vi.fn(async () => null),
      create: vi.fn((data) => data),
      save: vi.fn(async (data) => data),
    };
    refreshTokensRepository = {
      findOne: vi.fn(async () => null),
      findOneBy: vi.fn(async () => null),
      update: vi.fn(async () => ({ affected: 1 })),
      create: vi.fn((data) => data),
      save: vi.fn(async (data) => data),
    };
    jwtService = new JwtService({
      secret: JWT_TEST_KEY,
      signOptions: { expiresIn: 900 },
    });

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: usersRepository },
        {
          provide: getRepositoryToken(RefreshToken),
          useValue: refreshTokensRepository,
        },
        { provide: JwtService, useValue: jwtService },
        {
          provide: ConfigService,
          useValue: { get: (key: string) => env[key] },
        },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  describe('onModuleInit', () => {
    it('cria o administrador do .env quando não há usuários', async () => {
      await service.onModuleInit();

      expect(usersRepository.save).toHaveBeenCalledOnce();
      const [saved] = usersRepository.save.mock.calls[0];
      expect(saved).toMatchObject({
        name: 'Sergio',
        email: 'sergio@lojaes.com.br',
        role: 'Administrador',
      });
      expect(saved.passwordHash).not.toContain(ADMIN_PASSWORD);
      await expect(
        verifyPassword(ADMIN_PASSWORD, saved.passwordHash),
      ).resolves.toBe(true);
    });

    it('não cria ninguém quando já existem usuários', async () => {
      usersRepository.count.mockResolvedValueOnce(1);

      await service.onModuleInit();

      expect(usersRepository.save).not.toHaveBeenCalled();
    });

    it('não cria ninguém sem as variáveis do administrador', async () => {
      env.ERP_ADMIN_PASSWORD = undefined;

      await service.onModuleInit();

      expect(usersRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('com a senha certa, emite o access token e guarda só o hash do refresh', async () => {
      usersRepository.findOneBy.mockResolvedValueOnce(sergio);

      const session = await service.login(
        ' SERGIO@lojaes.com.br',
        ADMIN_PASSWORD,
      );

      expect(usersRepository.findOneBy).toHaveBeenCalledWith({
        email: 'sergio@lojaes.com.br',
      });
      expect(session.user).toEqual({ name: 'Sergio', role: 'Administrador' });
      await expect(
        jwtService.verifyAsync(session.accessToken),
      ).resolves.toMatchObject({
        sub: 'user-1',
        name: 'Sergio',
        role: 'Administrador',
      });
      const [stored] = refreshTokensRepository.save.mock.calls[0];
      expect(stored.userId).toBe('user-1');
      expect(stored.tokenHash).toBe(sha256(session.refreshToken));
      expect(stored.tokenHash).not.toBe(session.refreshToken);
      expect(stored.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('recusa a senha errada', async () => {
      usersRepository.findOneBy.mockResolvedValueOnce(sergio);

      await expect(service.login(sergio.email, 'errada')).rejects.toThrow(
        new UnauthorizedException('E-mail ou senha incorretos.'),
      );
      expect(refreshTokensRepository.save).not.toHaveBeenCalled();
    });

    it('recusa e-mail desconhecido com a mesma mensagem', async () => {
      await expect(
        service.login('ninguem@lojaes.com.br', ADMIN_PASSWORD),
      ).rejects.toThrow(
        new UnauthorizedException('E-mail ou senha incorretos.'),
      );
    });
  });

  describe('refresh', () => {
    function storedToken(overrides: Partial<RefreshToken> = {}): RefreshToken {
      return {
        id: 'rt-1',
        userId: 'user-1',
        user: sergio,
        tokenHash: sha256('cookie-1'),
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
        replacedByTokenId: null,
        createdAt: new Date(),
        ...overrides,
      };
    }

    // Token trocado por "rt-2" há `secondsAgo` segundos.
    function rotatedToken(secondsAgo: number): RefreshToken {
      return storedToken({
        revokedAt: new Date(Date.now() - secondsAgo * 1000),
        replacedByTokenId: 'rt-2',
      });
    }

    function expectAllSessionsRevoked() {
      expect(refreshTokensRepository.update).toHaveBeenCalledWith(
        { userId: 'user-1', revokedAt: IsNull() },
        { revokedAt: expect.any(Date) },
      );
    }

    it('troca o token usado por um novo, gravando qual o substitui', async () => {
      refreshTokensRepository.findOne.mockResolvedValueOnce(storedToken());

      const session = await service.refresh('cookie-1');

      expect(refreshTokensRepository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tokenHash: sha256('cookie-1') } }),
      );
      expect(refreshTokensRepository.update).toHaveBeenCalledWith(
        { id: 'rt-1', revokedAt: IsNull() },
        { revokedAt: expect.any(Date), replacedByTokenId: expect.any(String) },
      );
      const [, { replacedByTokenId }] =
        refreshTokensRepository.update.mock.calls[0];
      const [saved] = refreshTokensRepository.save.mock.calls[0];
      expect(saved.id).toBe(replacedByTokenId);
      expect(saved.tokenHash).toBe(sha256(session.refreshToken));
      expect(session.refreshToken).not.toBe('cookie-1');
      expect(session.user).toEqual({ name: 'Sergio', role: 'Administrador' });
    });

    it('token trocado há poucos segundos, com o substituto valendo: emite outra sessão (duas abas)', async () => {
      refreshTokensRepository.findOne.mockResolvedValueOnce(rotatedToken(3));
      refreshTokensRepository.findOneBy.mockResolvedValueOnce(
        storedToken({ id: 'rt-2' }),
      );

      const session = await service.refresh('cookie-1');

      expect(refreshTokensRepository.findOneBy).toHaveBeenCalledWith({
        id: 'rt-2',
      });
      expect(session.user).toEqual({ name: 'Sergio', role: 'Administrador' });
      expect(refreshTokensRepository.save).toHaveBeenCalledOnce();
      expect(refreshTokensRepository.update).not.toHaveBeenCalled();
    });

    it('token trocado há mais de 10 s: derruba todas as sessões do usuário', async () => {
      refreshTokensRepository.findOne.mockResolvedValueOnce(rotatedToken(11));

      await expect(service.refresh('cookie-1')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expectAllSessionsRevoked();
      expect(refreshTokensRepository.save).not.toHaveBeenCalled();
    });

    it('token trocado há pouco, mas com o substituto encerrado (logout): derruba todas', async () => {
      refreshTokensRepository.findOne.mockResolvedValueOnce(rotatedToken(3));
      refreshTokensRepository.findOneBy.mockResolvedValueOnce(
        storedToken({ id: 'rt-2', revokedAt: new Date() }),
      );

      await expect(service.refresh('cookie-1')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expectAllSessionsRevoked();
      expect(refreshTokensRepository.save).not.toHaveBeenCalled();
    });

    it('token encerrado no logout não tem tolerância, mesmo há pouco', async () => {
      refreshTokensRepository.findOne.mockResolvedValueOnce(
        storedToken({ revokedAt: new Date() }),
      );

      await expect(service.refresh('cookie-1')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expectAllSessionsRevoked();
      expect(refreshTokensRepository.save).not.toHaveBeenCalled();
    });

    it('recusa token vencido', async () => {
      refreshTokensRepository.findOne.mockResolvedValueOnce(
        storedToken({ expiresAt: new Date(Date.now() - 1) }),
      );

      await expect(service.refresh('cookie-1')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(refreshTokensRepository.save).not.toHaveBeenCalled();
    });

    it('recusa token desconhecido ou ausente', async () => {
      await expect(service.refresh('nada')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      await expect(service.refresh(undefined)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('perdendo a troca para um pedido simultâneo, segue pela tolerância', async () => {
      refreshTokensRepository.findOne.mockResolvedValueOnce(storedToken());
      refreshTokensRepository.update.mockResolvedValueOnce({ affected: 0 });
      // Relida, a linha já está trocada; o substituto ainda está sendo gravado.
      refreshTokensRepository.findOneBy
        .mockResolvedValueOnce(rotatedToken(0))
        .mockResolvedValueOnce(null);

      const session = await service.refresh('cookie-1');

      expect(session.user).toEqual({ name: 'Sergio', role: 'Administrador' });
      expect(refreshTokensRepository.save).toHaveBeenCalledOnce();
    });

    it('perdendo a troca para um logout simultâneo, recusa', async () => {
      refreshTokensRepository.findOne.mockResolvedValueOnce(storedToken());
      refreshTokensRepository.update.mockResolvedValueOnce({ affected: 0 });
      refreshTokensRepository.findOneBy.mockResolvedValueOnce(
        storedToken({ revokedAt: new Date() }),
      );

      await expect(service.refresh('cookie-1')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(refreshTokensRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('revoga o token do cookie', async () => {
      await service.logout('cookie-1');

      expect(refreshTokensRepository.update).toHaveBeenCalledWith(
        { tokenHash: sha256('cookie-1'), revokedAt: IsNull() },
        { revokedAt: expect.any(Date) },
      );
    });

    it('sem cookie, não faz nada', async () => {
      await service.logout(undefined);

      expect(refreshTokensRepository.update).not.toHaveBeenCalled();
    });
  });
});
