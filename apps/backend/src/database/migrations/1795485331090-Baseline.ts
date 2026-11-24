import { MigrationInterface, QueryRunner } from 'typeorm';

export class Baseline1795485331090 implements MigrationInterface {
  name = 'Baseline1795485331090';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "users" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(100) NOT NULL,
                "email" character varying(254) NOT NULL,
                "passwordHash" character varying(255) NOT NULL,
                "role" character varying(50) NOT NULL,
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"),
                CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "refresh_tokens" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "userId" uuid NOT NULL,
                "tokenHash" character varying(64) NOT NULL,
                "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL,
                "revokedAt" TIMESTAMP WITH TIME ZONE,
                "replacedByTokenId" uuid,
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_c25bc63d248ca90e8dcc1d92d06" UNIQUE ("tokenHash"),
                CONSTRAINT "PK_7d8bee0204106019488c4c50ffa" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "categories" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(100) NOT NULL,
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_8b0be371d28245da6e4f4b61878" UNIQUE ("name"),
                CONSTRAINT "PK_24dbc6126a28ff948da33e97d3b" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "products" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "codeNumber" SERIAL NOT NULL,
                "code" character varying(16),
                "name" character varying(150) NOT NULL,
                "barcode" character varying(14),
                "category" character varying(100) NOT NULL,
                "basePrice" integer NOT NULL,
                "pixDiscountPercent" numeric(5, 2) NOT NULL DEFAULT '0',
                "costPrice" integer NOT NULL DEFAULT '0',
                "stockQuantity" integer NOT NULL DEFAULT '0',
                "minStock" integer NOT NULL DEFAULT '0',
                "idealStock" integer NOT NULL DEFAULT '0',
                "location" character varying(100),
                "sublocation" character varying(100),
                "description" text,
                "imageUrl" character varying NOT NULL,
                "imageKey" character varying NOT NULL,
                "isActiveInCatalog" boolean NOT NULL DEFAULT true,
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_983da51db2803f90eb7b24c7239" UNIQUE ("codeNumber"),
                CONSTRAINT "UQ_7cfc24d6c24f0ec91294003d6b8" UNIQUE ("code"),
                CONSTRAINT "UQ_adfc522baf9d9b19cd7d9461b7e" UNIQUE ("barcode"),
                CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "sales" (
                "id" uuid NOT NULL,
                "subtotal" integer NOT NULL,
                "discount" integer NOT NULL DEFAULT '0',
                "total" integer NOT NULL,
                "receivedAmount" integer,
                "paymentMethod" character varying(20) NOT NULL,
                "soldAt" TIMESTAMP WITH TIME ZONE NOT NULL,
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_4f0bc990ae81dba46da680895ea" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "sale_items" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "saleId" uuid NOT NULL,
                "productId" uuid NOT NULL,
                "name" character varying(150) NOT NULL,
                "quantity" integer NOT NULL,
                "unitPrice" integer NOT NULL,
                CONSTRAINT "PK_5a7dc5b4562a9e590528b3e08ab" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "stock_movements" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "productId" uuid NOT NULL,
                "type" character varying(20) NOT NULL,
                "quantity" integer NOT NULL,
                "previousStock" integer NOT NULL,
                "resultingStock" integer NOT NULL,
                "date" character varying(10) NOT NULL,
                "supplierName" character varying(150),
                "invoiceNumber" character varying(50),
                "unitCost" integer,
                "lot" character varying(50),
                "expiresAt" character varying(7),
                "reason" character varying(255),
                "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_57a26b190618550d8e65fb860e7" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_fe8f81647152d8bfb9c7c4e490" ON "stock_movements" ("productId", "createdAt")
        `);
    await queryRunner.query(`
            ALTER TABLE "refresh_tokens"
            ADD CONSTRAINT "FK_610102b60fea1455310ccd299de" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "sale_items"
            ADD CONSTRAINT "FK_c642be08de5235317d4cf3deb40" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "sale_items" DROP CONSTRAINT "FK_c642be08de5235317d4cf3deb40"
        `);
    await queryRunner.query(`
            ALTER TABLE "refresh_tokens" DROP CONSTRAINT "FK_610102b60fea1455310ccd299de"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_fe8f81647152d8bfb9c7c4e490"
        `);
    await queryRunner.query(`
            DROP TABLE "stock_movements"
        `);
    await queryRunner.query(`
            DROP TABLE "sale_items"
        `);
    await queryRunner.query(`
            DROP TABLE "sales"
        `);
    await queryRunner.query(`
            DROP TABLE "products"
        `);
    await queryRunner.query(`
            DROP TABLE "categories"
        `);
    await queryRunner.query(`
            DROP TABLE "refresh_tokens"
        `);
    await queryRunner.query(`
            DROP TABLE "users"
        `);
  }
}
