-- Preços do produto: cashPrice e cardPrice deixam de ser colunas.
--
--   cardPrice  ->  basePrice           (renomeada: o preço base é o do cartão)
--   cashPrice  ->  pixDiscountPercent  (o desconto que leva o preço base ao
--                                       preço Pix que o produto já tinha)
--
-- O preço Pix e o valor do desconto passam a ser calculados pela API.
--
-- Quando rodar: em produção (onde o TypeORM não sincroniza o schema) e em
-- qualquer banco de dev/QA que já tenha produtos, ANTES de subir o backend
-- novo. Em bancos novos, não é preciso: o synchronize cria as colunas certas.
--
-- Pode rodar mais de uma vez. O desconto é arredondado em 2 casas, então o
-- preço Pix de um produto antigo pode mudar em até 1 centavo.
--
--   psql -h <host> -U <usuario> -d <banco> -f scripts/migrate-pricing.sql

BEGIN;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS "pixDiscountPercent" numeric(5,2) NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'products' AND column_name = 'cardPrice'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'products' AND column_name = 'basePrice'
  ) THEN
    ALTER TABLE products RENAME COLUMN "cardPrice" TO "basePrice";
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'products' AND column_name = 'cashPrice'
  ) THEN
    UPDATE products
    SET "pixDiscountPercent" = LEAST(
      99.99,
      GREATEST(
        0,
        ROUND((1 - "cashPrice"::numeric / "basePrice") * 100, 2)
      )
    )
    WHERE "basePrice" > 0;

    ALTER TABLE products DROP COLUMN "cashPrice";
  END IF;
END $$;

COMMIT;
