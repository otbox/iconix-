import { MigrationInterface, QueryRunner } from 'typeorm';

// Fornecedor cadastrado (#306/#299):
//   - tabela nova: suppliers (nome e telefone opcional)
//   - products.supplierId: o fornecedor de onde o produto costuma vir
//   - stock_movements.supplierId: o fornecedor cadastrado da entrada
//
// As duas colunas aceitam NULL e não têm FK (o service confere se o fornecedor
// existe antes de ligar): produtos e movimentações antigos ficam sem
// fornecedor, e o código anterior segue funcionando durante o deploy.
//
// Reversível. O down perde os fornecedores cadastrados e as ligações com eles;
// o nome do fornecedor das entradas continua em stock_movements.supplierName.
export class Fornecedores1796073689502 implements MigrationInterface {
  name = 'Fornecedores1796073689502';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "suppliers" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(150) NOT NULL,
                "phone" character varying(20),
                "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
                CONSTRAINT "PK_b70ac51766a9e3144f778cfe81e" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "stock_movements"
            ADD "supplierId" uuid
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ADD "supplierId" uuid
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "products" DROP COLUMN "supplierId"
        `);
    await queryRunner.query(`
            ALTER TABLE "stock_movements" DROP COLUMN "supplierId"
        `);
    await queryRunner.query(`
            DROP TABLE "suppliers"
        `);
  }
}
