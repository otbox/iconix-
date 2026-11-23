-- Estoque mínimo da loja, com mínimo próprio opcional no produto.
--
--   products."minStock"  int NOT NULL DEFAULT 0  ->  int NULL DEFAULT NULL
--                        (null: o produto usa o mínimo padrão da loja)
--   stock_settings       tabela nova, uma linha (id 1) com o mínimo padrão
--                        da loja, que começa em 3 unidades
--
-- Os produtos com mínimo 0 (o default de antes, "o cadastro não definiu")
-- passam a usar o mínimo da loja. Isso só acontece quando a linha de
-- stock_settings nasce: depois, um 0 é um mínimo gravado de propósito.
--
-- Quando rodar: em produção (onde o TypeORM não sincroniza o schema),
-- ANTES de subir o backend novo. Em dev/QA não é preciso: o synchronize
-- ajusta a coluna e o boot do backend cria a configuração e converte os 0.
--
-- Pode rodar mais de uma vez.
--
--   psql -h <host> -U <usuario> -d <banco> -f scripts/migrate-min-stock.sql

BEGIN;

ALTER TABLE products
  ALTER COLUMN "minStock" DROP NOT NULL,
  ALTER COLUMN "minStock" SET DEFAULT NULL;

CREATE TABLE IF NOT EXISTS stock_settings (
  id integer PRIMARY KEY,
  "defaultMinStock" integer NOT NULL DEFAULT 3,
  "updatedAt" timestamp NOT NULL DEFAULT now()
);

WITH created AS (
  INSERT INTO stock_settings (id, "defaultMinStock")
  VALUES (1, 3)
  ON CONFLICT (id) DO NOTHING
  RETURNING id
)
UPDATE products SET "minStock" = NULL
WHERE "minStock" = 0 AND EXISTS (SELECT 1 FROM created);

COMMIT;
