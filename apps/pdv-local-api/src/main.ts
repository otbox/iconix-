import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { configureApp } from './app.config.js';
import { AppModule } from './app.module.js';

const DEFAULT_PORT = 3001;

/**
 * Porta da API local. Usa PDV_LOCAL_API_PORT, e não o `PORT` genérico: no
 * Windows uma variável PORT do sistema faria o sidecar escutar em outra porta
 * enquanto o app continua chamando a 3001.
 */
function localApiPort(): number {
  const configured = Number(process.env.PDV_LOCAL_API_PORT ?? DEFAULT_PORT);
  return Number.isInteger(configured) && configured > 0 && configured <= 65535
    ? configured
    : DEFAULT_PORT;
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  // Para o envio automático das vendas ao fechar o caixa.
  app.enableShutdownHooks();
  const port = localApiPort();
  // 127.0.0.1, e não 0.0.0.0: só o próprio computador precisa falar com o
  // caixa. Isso também evita o prompt do Windows Firewall e o caso em que
  // `localhost` resolve para IPv6 (::1) e não chega no servidor IPv4.
  await app.listen(port, '127.0.0.1');
  console.log(`pdv-local-api ouvindo em http://127.0.0.1:${port}`);
}
await bootstrap();
