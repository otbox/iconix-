import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { configureApp } from './app.config.js';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  // Sem isso, o watch mode (nest start --watch) às vezes falha com
  // EADDRINUSE: o SIGTERM mata o processo antes do pool do Postgres e do
  // servidor HTTP liberarem a porta, e o próximo processo tenta bindar antes
  // dela ser de fato liberada pelo SO.
  app.enableShutdownHooks();

  const config = new DocumentBuilder()
    .setTitle('Iconix API')
    .setDescription('Documentação da API do backend Iconix')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const documentFactory = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, documentFactory);

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
