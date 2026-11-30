import { MigrationInterface, QueryRunner } from 'typeorm';

// Dados da loja (#162): tabela store_settings, com uma linha só (id 1, loja
// única). A linha não nasce aqui: o StoreService cria no boot, com os textos
// de default-store-settings.constant.ts, só quando a tabela está vazia.
export class DadosDaLoja1796073564353 implements MigrationInterface {
  name = 'DadosDaLoja1796073564353';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "store_settings" (
                "id" integer NOT NULL,
                "openingHours" jsonb NOT NULL,
                "pickupAddress" character varying(300),
                "warrantyTitle" character varying(100),
                "warrantyExchangePolicy" character varying(300),
                "warrantyPeriod" character varying(150),
                "stockLocation" character varying(100),
                "newArrivalsNotice" character varying(200),
                "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_4da44f346b360f378f1489b6199" PRIMARY KEY ("id")
            )
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DROP TABLE "store_settings"
        `);
  }
}
