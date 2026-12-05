import { MigrationInterface, QueryRunner } from 'typeorm';

// Promoção do produto (#243), gravada no próprio produto:
//   - products.promotionType: 'percent' ou 'fixed'
//   - products.promotionValue: % inteiro (percent) ou centavos (fixed)
//   - products.promotionStartsOn e products.promotionEndsOn: primeiro e
//     último dia, os dois inclusive
//
// Todas opcionais: os produtos que já existem ficam sem promoção. O preço
// promocional não é gravado (sai de calculateEffectivePricing na leitura).
//
// O down apaga as promoções gravadas.
export class ProdutoPromocao1796074352191 implements MigrationInterface {
  name = 'ProdutoPromocao1796074352191';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "products"
            ADD "promotionType" character varying(10)
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ADD "promotionValue" integer
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ADD "promotionStartsOn" date
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ADD "promotionEndsOn" date
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "products" DROP COLUMN "promotionEndsOn"
        `);
    await queryRunner.query(`
            ALTER TABLE "products" DROP COLUMN "promotionStartsOn"
        `);
    await queryRunner.query(`
            ALTER TABLE "products" DROP COLUMN "promotionValue"
        `);
    await queryRunner.query(`
            ALTER TABLE "products" DROP COLUMN "promotionType"
        `);
  }
}
