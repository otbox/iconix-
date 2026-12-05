import { MigrationInterface, QueryRunner } from 'typeorm';

// Subcategorias (#304/#297): tabela subcategories (nome único dentro da
// categoria; sai junto com a categoria) e products.subcategoryId, opcional.
// Os produtos de antes ficam com NULL; excluir a subcategoria anula o campo.
//
// Reversível: o down apaga as subcategorias e o vínculo dos produtos.
export class Subcategorias1796083200000 implements MigrationInterface {
  name = 'Subcategorias1796083200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "subcategories" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(100) NOT NULL,
                "categoryId" uuid NOT NULL,
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_45aa12007713728e241d091775d" UNIQUE ("categoryId", "name"),
                CONSTRAINT "PK_793ef34ad0a3f86f09d4837007c" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ADD "subcategoryId" uuid
        `);
    await queryRunner.query(`
            ALTER TABLE "subcategories"
            ADD CONSTRAINT "FK_d1fe096726c3c5b8a500950e448" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ADD CONSTRAINT "FK_7527f75cb36bea4b7f2b86f7d1d" FOREIGN KEY ("subcategoryId") REFERENCES "subcategories"("id") ON DELETE SET NULL ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "products" DROP CONSTRAINT "FK_7527f75cb36bea4b7f2b86f7d1d"
        `);
    await queryRunner.query(`
            ALTER TABLE "subcategories" DROP CONSTRAINT "FK_d1fe096726c3c5b8a500950e448"
        `);
    await queryRunner.query(`
            ALTER TABLE "products" DROP COLUMN "subcategoryId"
        `);
    await queryRunner.query(`
            DROP TABLE "subcategories"
        `);
  }
}
