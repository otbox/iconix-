import { createHash, randomBytes, randomUUID } from 'node:crypto';
import {
  Injectable,
  Logger,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import {
  ADMIN_ROLE,
  REFRESH_TOKEN_BYTES,
  REFRESH_TOKEN_REUSE_INTERVAL_MS,
  REFRESH_TOKEN_TTL_MS,
} from './auth.constants.js';
import type { AccessTokenPayload, IssuedSession } from './auth.types.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { User } from './entities/user.entity.js';
import { hashPassword, verifyPassword } from './password-hasher.js';

const INVALID_CREDENTIALS_MESSAGE = 'E-mail ou senha incorretos.';
const INVALID_SESSION_MESSAGE = 'Sessão expirada. Faça login de novo.';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);
  private dummyPasswordHash?: Promise<string>;

  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokensRepository: Repository<RefreshToken>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  // Ainda não há cadastro de usuários: o dono da loja entra com o
  // administrador criado aqui, a partir do .env, só se a tabela estiver vazia.
  async onModuleInit(): Promise<void> {
    const count = await this.usersRepository.count();
    if (count > 0) return;

    const name = this.configService.get<string>('ERP_ADMIN_NAME')?.trim();
    const email = this.configService.get<string>('ERP_ADMIN_EMAIL')?.trim();
    const password = this.configService.get<string>('ERP_ADMIN_PASSWORD');
    if (!name || !email || !password) {
      this.logger.warn(
        'Nenhum usuário cadastrado. Defina ERP_ADMIN_NAME, ERP_ADMIN_EMAIL e ' +
          'ERP_ADMIN_PASSWORD para criar o administrador do ERP.',
      );
      return;
    }

    await this.usersRepository.save(
      this.usersRepository.create({
        name,
        email: normalizeEmail(email),
        passwordHash: await hashPassword(password),
        role: ADMIN_ROLE,
      }),
    );
  }

  async login(email: string, password: string): Promise<IssuedSession> {
    const user = await this.usersRepository.findOneBy({
      email: normalizeEmail(email),
    });
    // Sem usuário, a senha é comparada mesmo assim com um hash qualquer: a
    // resposta leva o mesmo tempo e não revela quais e-mails existem.
    const passwordHash = user?.passwordHash ?? (await this.getDummyHash());
    const isPasswordValid = await verifyPassword(password, passwordHash);
    if (!user || !isPasswordValid) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    return this.issueSession(user);
  }

  // Troca o refresh token por um novo (rotação). Cada token vale uma vez,
  // com a tolerância de REFRESH_TOKEN_REUSE_INTERVAL_MS para várias abas.
  async refresh(rawToken: string | undefined): Promise<IssuedSession> {
    if (!rawToken) throw new UnauthorizedException(INVALID_SESSION_MESSAGE);

    const stored = await this.refreshTokensRepository.findOne({
      where: { tokenHash: hashToken(rawToken) },
      relations: { user: true },
    });
    if (!stored) throw new UnauthorizedException(INVALID_SESSION_MESSAGE);

    let revoked: RefreshToken | null = stored;
    if (!stored.revokedAt) {
      if (stored.expiresAt.getTime() <= Date.now()) {
        throw new UnauthorizedException(INVALID_SESSION_MESSAGE);
      }

      // O UPDATE condicional garante que só um pedido troca este token, e
      // grava junto qual token o substitui.
      const replacementId = randomUUID();
      const result = await this.refreshTokensRepository.update(
        { id: stored.id, revokedAt: IsNull() },
        { revokedAt: new Date(), replacedByTokenId: replacementId },
      );
      if (result.affected) return this.issueSession(stored.user, replacementId);

      // Outro pedido revogou o token entre a leitura e o UPDATE.
      revoked = await this.refreshTokensRepository.findOneBy({
        id: stored.id,
      });
      if (!revoked) throw new UnauthorizedException(INVALID_SESSION_MESSAGE);
    }

    if (await this.isToleratedReuse(revoked)) {
      return this.issueSession(stored.user);
    }

    // Um token já trocado voltou fora da janela, ou depois do logout: alguém
    // pode ter copiado o cookie. Todas as sessões do usuário caem, e ele
    // entra de novo com a senha.
    await this.revokeAllSessions(stored.userId);
    throw new UnauthorizedException(INVALID_SESSION_MESSAGE);
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;

    await this.refreshTokensRepository.update(
      { tokenHash: hashToken(rawToken), revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  // Reuso tolerado: o token foi trocado (não encerrado) há poucos segundos e
  // o que o substituiu continua valendo. Logout ou queda de todas as sessões
  // revogam o substituto, e aí a tolerância acaba.
  private async isToleratedReuse(token: RefreshToken): Promise<boolean> {
    if (!token.revokedAt || !token.replacedByTokenId) return false;

    const elapsed = Date.now() - token.revokedAt.getTime();
    if (elapsed > REFRESH_TOKEN_REUSE_INTERVAL_MS) return false;

    const replacement = await this.refreshTokensRepository.findOneBy({
      id: token.replacedByTokenId,
    });
    // Sem a linha: o pedido que trocou o token ainda está gravando o
    // substituto (tokens só somem junto com o usuário).
    return !replacement || replacement.revokedAt === null;
  }

  private async revokeAllSessions(userId: string): Promise<void> {
    await this.refreshTokensRepository.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  private async issueSession(
    user: User,
    refreshTokenId: string = randomUUID(),
  ): Promise<IssuedSession> {
    const payload: AccessTokenPayload = {
      sub: user.id,
      name: user.name,
      role: user.role,
    };
    const accessToken = await this.jwtService.signAsync(payload);

    const refreshToken = randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
    await this.refreshTokensRepository.save(
      this.refreshTokensRepository.create({
        id: refreshTokenId,
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      }),
    );

    return {
      accessToken,
      refreshToken,
      user: { name: user.name, role: user.role },
    };
  }

  private getDummyHash(): Promise<string> {
    this.dummyPasswordHash ??= hashPassword(randomBytes(16).toString('hex'));
    return this.dummyPasswordHash;
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
