import { MigrationInterface, QueryRunner } from 'typeorm';

// Delta da qa sobre o Baseline (o schema da main de 2026-11-19):
//   - tabelas novas: operators (#169), catalog_searches e stock_settings (#183)
//   - categories.position, sales.priceMismatch/operatorId/operatorName
//   - products.minStock passa a aceitar NULL ("usa o mínimo padrão da loja")
//
// Substitui scripts/migrate-min-stock.sql: cria a linha de stock_settings e
// converte os minStock 0 (o default de antes, "o cadastro não definiu") em
// NULL, o que o boot do backend também faria na primeira subida.
//
// Reversível, mas o down perde uma informação: o minStock NULL volta como 0.
export class OperadoresBuscasEstoqueMinimo1795485375490 implements MigrationInterface {
  name = 'OperadoresBuscasEstoqueMinimo1795485375490';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "operators" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(100) NOT NULL,
                "active" boolean NOT NULL DEFAULT true,
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_3d02b3692836893720335a79d1b" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "catalog_searches" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "term" character varying(100) NOT NULL,
                "searchedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_d403d14425a36f3cbf4f0a62620" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_5fc2e46bd538a378f64840b14a" ON "catalog_searches" ("searchedAt")
        `);
    await queryRunner.query(`
            CREATE TABLE "stock_settings" (
                "id" integer NOT NULL,
                "defaultMinStock" integer NOT NULL DEFAULT '3',
                "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_8f126fc6454a23770b056e0f987" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "categories"
            ADD "position" integer
        `);
    await queryRunner.query(`
            ALTER TABLE "sales"
            ADD "priceMismatch" boolean NOT NULL DEFAULT false
        `);
    await queryRunner.query(`
            ALTER TABLE "sales"
            ADD "operatorId" uuid
        `);
    await queryRunner.query(`
            ALTER TABLE "sales"
            ADD "operatorName" character varying(100)
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ALTER COLUMN "minStock" DROP NOT NULL
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ALTER COLUMN "minStock" DROP DEFAULT
        `);
    // Mínimo padrão da loja: 3 unidades (DEFAULT_STORE_MIN_STOCK em
    // stock-settings.entity.ts na data desta migration).
    await queryRunner.query(`
            INSERT INTO "stock_settings" ("id", "defaultMinStock")
            VALUES (1, 3)
        `);
    await queryRunner.query(`
            UPDATE "products"
            SET "minStock" = NULL
            WHERE "minStock" = 0
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // NOT NULL não aceita o "usa o padrão da loja": volta como 0.
    await queryRunner.query(`
            UPDATE "products"
            SET "minStock" = 0
            WHERE "minStock" IS NULL
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ALTER COLUMN "minStock"
            SET DEFAULT '0'
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ALTER COLUMN "minStock"
            SET NOT NULL
        `);
    await queryRunner.query(`
            ALTER TABLE "sales" DROP COLUMN "operatorName"
        `);
    await queryRunner.query(`
            ALTER TABLE "sales" DROP COLUMN "operatorId"
        `);
    await queryRunner.query(`
            ALTER TABLE "sales" DROP COLUMN "priceMismatch"
        `);
    await queryRunner.query(`
            ALTER TABLE "categories" DROP COLUMN "position"
        `);
    await queryRunner.query(`
            DROP TABLE "stock_settings"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_5fc2e46bd538a378f64840b14a"
        `);
    await queryRunner.query(`
            DROP TABLE "catalog_searches"
        `);
    await queryRunner.query(`
            DROP TABLE "operators"
        `);
  }
}
