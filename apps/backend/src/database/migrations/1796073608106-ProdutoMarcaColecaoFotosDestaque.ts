import { MigrationInterface, QueryRunner } from 'typeorm';

// Campos novos do produto (#213):
//   - products.brand e products.variant: marca e detalhe (#158)
//   - products.collection e products.highlights: coleção e características (#164)
//   - products.isFeatured: destaque na vitrine (#160)
//   - tabela product_images: fotos adicionais, depois da principal (#163)
//
// Todos opcionais ou com default: os produtos que já existem ficam sem marca,
// detalhe, coleção, características e fotos extras, e fora dos destaques.
//
// O down apaga esses dados (as linhas de product_images, mas não os arquivos
// delas no storage).
export class ProdutoMarcaColecaoFotosDestaque1796073608106 implements MigrationInterface {
  name = 'ProdutoMarcaColecaoFotosDestaque1796073608106';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "product_images" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "productId" uuid NOT NULL,
                "url" character varying NOT NULL,
                "key" character varying NOT NULL,
                "position" integer NOT NULL,
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_1974264ea7265989af8392f63a1" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_41ff0c3ddf82ba1d3fe902d2fd" ON "product_images" ("productId", "position")
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ADD "brand" character varying(60)
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ADD "variant" character varying(60)
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ADD "collection" character varying(60)
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ADD "highlights" jsonb NOT NULL DEFAULT '[]'::jsonb
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ADD "isFeatured" boolean NOT NULL DEFAULT false
        `);
    await queryRunner.query(`
            ALTER TABLE "product_images"
            ADD CONSTRAINT "FK_b367708bf720c8dd62fc6833161" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "product_images" DROP CONSTRAINT "FK_b367708bf720c8dd62fc6833161"
        `);
    await queryRunner.query(`
            ALTER TABLE "products" DROP COLUMN "isFeatured"
        `);
    await queryRunner.query(`
            ALTER TABLE "products" DROP COLUMN "highlights"
        `);
    await queryRunner.query(`
            ALTER TABLE "products" DROP COLUMN "collection"
        `);
    await queryRunner.query(`
            ALTER TABLE "products" DROP COLUMN "variant"
        `);
    await queryRunner.query(`
            ALTER TABLE "products" DROP COLUMN "brand"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_41ff0c3ddf82ba1d3fe902d2fd"
        `);
    await queryRunner.query(`
            DROP TABLE "product_images"
        `);
  }
}
