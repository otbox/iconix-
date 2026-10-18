import { randomBytes } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

const logger = new Logger('AuthModule');

// Em produção, sem JWT_SECRET o backend não sobe. Em dev, cada boot sorteia
// um segredo: os access tokens antigos deixam de valer, mas o ERP renova a
// sessão sozinho pelo refresh token, que fica no banco.
export function resolveJwtSecret(config: ConfigService): string {
  const secret = config.get<string>('JWT_SECRET')?.trim();
  if (secret) return secret;

  if (config.get<string>('NODE_ENV') === 'production') {
    throw new Error('Defina JWT_SECRET para subir o backend em produção.');
  }

  logger.warn(
    'JWT_SECRET não definido: usando um segredo sorteado neste boot.',
  );
  return randomBytes(48).toString('base64');
}
