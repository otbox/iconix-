import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';

// Origens permitidas em dev: ERP (5174), Catalog (5175) e o PDV Local API
// (3001). Em produção, defina CORS_ORIGINS com uma lista separada por
// vírgula (ex: "https://erp.exemplo.com,https://catalogo.exemplo.com").
const DEFAULT_CORS_ORIGINS = [
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:3001',
];

// A janela do Tauri tem origem própria (o WebView não usa a origem do
// servidor), então o PDV desktop precisa dela liberada mesmo em produção. Um
// site não consegue forjar o header Origin, então manter estas origens sempre
// liberadas não abre o backend para a web.
const TAURI_ORIGINS = ['tauri://localhost', 'http://tauri.localhost'];

export function getCorsOrigins(): string[] {
  const configured = process.env.CORS_ORIGINS;
  const origins = configured
    ? configured
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0)
    : DEFAULT_CORS_ORIGINS;
  return [...new Set([...origins, ...TAURI_ORIGINS])];
}

// Extraído do bootstrap para ser reaproveitado nos testes e2e, que criam a
// aplicação via Test.createTestingModule() e não passam por main.ts.
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api/v1', { exclude: ['/'] });
  // O refresh token do ERP chega por cookie (veja src/auth/refresh-cookie.ts).
  app.use(cookieParser());
  app.enableCors({ origin: getCorsOrigins(), credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
