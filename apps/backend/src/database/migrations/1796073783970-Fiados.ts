import { MigrationInterface, QueryRunner } from 'typeorm';

// Tabela nova: fiados (#302), o caderninho do balcão no ERP. Só cria a tabela
// e o índice da listagem (situação + data prevista); não mexe em dado
// existente.
//
// Reversível: o down apaga a tabela e, com ela, os fiados anotados.
export class Fiados1796073783970 implements MigrationInterface {
  name = 'Fiados1796073783970';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "fiados" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "customerName" character varying(120) NOT NULL,
                "amount" integer NOT NULL,
                "dueDate" character varying(10) NOT NULL,
                "note" character varying(255),
                "status" character varying(10) NOT NULL DEFAULT 'pending',
                "paidAt" TIMESTAMP WITH TIME ZONE,
                "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_e5751afb1f3c6df506302135f23" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_e981482740260b15e2d070a61e" ON "fiados" ("status", "dueDate")
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DROP INDEX "public"."IDX_e981482740260b15e2d070a61e"
        `);
    await queryRunner.query(`
            DROP TABLE "fiados"
        `);
  }
}
