import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ROUTE_PATHS } from '../../routePaths.js';
import { BackendRequestError } from '../../services/backendApi.js';
import {
  createProduct,
  PRODUCT_CATEGORIES,
  type Product,
} from '../../services/productsApi.js';
import { parsePriceToCents } from './productForm.js';
import styles from './ProductRegistrationPage.module.css';

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

function getSubmitError(error: unknown): string {
  if (error instanceof BackendRequestError) {
    if (error.status === 413) return 'A imagem deve ter no máximo 5 MB.';
    if (error.status === 415) return 'Use uma imagem JPEG, PNG ou WebP.';
    if (error.status === 400) return error.message;
  }

  return 'Não foi possível cadastrar o produto. Verifique a conexão e tente novamente.';
}

export function ProductRegistrationPage() {
  const formRef = useRef<HTMLFormElement>(null);
  const [image, setImage] = useState<File>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string>();
  const [createdProduct, setCreatedProduct] = useState<Product>();
  const imagePreview = useMemo(
    () => (image ? URL.createObjectURL(image) : undefined),
    [image],
  );

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  function handleImageChange(file: File | undefined) {
    setError(undefined);

    if (!file) {
      setImage(undefined);
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setImage(undefined);
      setError('Use uma imagem JPEG, PNG ou WebP.');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setImage(undefined);
      setError('A imagem deve ter no máximo 5 MB.');
      return;
    }

    setImage(file);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    setCreatedProduct(undefined);

    const data = new FormData(event.currentTarget);
    const price = parsePriceToCents(String(data.get('sellingPrice') ?? ''));

    if (!price) {
      setError('Informe um preço maior que zero. Exemplo: 19,90.');
      return;
    }
    data.set('sellingPrice', String(price));
    const costValue = String(data.get('costPrice') ?? '').trim();
    if (costValue) {
      const costPrice = parsePriceToCents(costValue);
      if (costPrice === undefined) {
        setError('Informe um preço de custo válido, maior ou igual a zero.');
        return;
      }
      data.set('costPrice', String(costPrice));
    } else {
      data.delete('costPrice');
    }
    if (!data.get('category')) {
      setError('Selecione uma categoria.');
      return;
    }
    if (!image) {
      setError('Selecione uma imagem do produto.');
      return;
    }
    data.set('image', image);
    setIsSubmitting(true);

    try {
      const product = await createProduct(data);
      setCreatedProduct(product);
      formRef.current?.reset();
      setImage(undefined);
    } catch (submitError) {
      setError(getSubmitError(submitError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.eyebrow}>Catálogo</p>
          <h1>Cadastrar produto</h1>
          <p className={styles.subtitle}>
            Preencha os dados que serão exibidos no catálogo e usados no PDV.
          </p>
        </div>
        <Link className={styles.backLink} to={ROUTE_PATHS.products}>
          Voltar para produtos
        </Link>
      </header>

      {createdProduct && (
        <div className={styles.success} role="status">
          <span className={styles.statusIcon} aria-hidden="true">
            ✓
          </span>
          <div>
            <strong>Produto cadastrado com sucesso</strong>
            <p>{createdProduct.name} já está disponível no catálogo.</p>
          </div>
        </div>
      )}

      {error && (
        <div className={styles.error} role="alert">
          <strong>Revise o cadastro</strong>
          <p>{error}</p>
        </div>
      )}

      <form ref={formRef} className={styles.form} onSubmit={handleSubmit}>
        <section className={styles.card} aria-labelledby="product-data-title">
          <div className={styles.cardHeader}>
            <span className={styles.step}>1</span>
            <div>
              <h2 id="product-data-title">Dados do produto</h2>
              <p>Informações básicas para identificar e vender o item.</p>
            </div>
          </div>

          <div className={styles.fields}>
            <div className={`${styles.field} ${styles.fullWidth}`}>
              <label htmlFor="name">Nome do produto</label>
              <input
                id="name"
                name="name"
                maxLength={150}
                required
                placeholder="Ex.: Café torrado 500 g"
              />
              <span className={styles.hint}>
                Use o nome que o cliente verá no catálogo.
              </span>
            </div>

            <div className={styles.field}>
              <label htmlFor="barcode">
                Código de barras <span>(em breve)</span>
              </label>
              <input
                id="barcode"
                name="barcode"
                maxLength={64}
                disabled
                autoComplete="off"
                placeholder="Ex.: 7891234567890"
              />
              <span className={styles.hint}>
                Disponível em uma próxima atualização.
              </span>
            </div>

            <div className={styles.field}>
              <label htmlFor="category">Categoria</label>
              <select
                id="category"
                name="category"
                defaultValue="Outros"
                required
              >
                {PRODUCT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="sellingPrice">Preço de venda</label>
              <div className={styles.priceInput}>
                <span>R$</span>
                <input
                  id="sellingPrice"
                  name="sellingPrice"
                  inputMode="decimal"
                  required
                  placeholder="0,00"
                  aria-describedby="price-hint"
                />
              </div>
              <span id="price-hint" className={styles.hint}>
                Use vírgula para os centavos.
              </span>
            </div>

            <div className={styles.field}>
              <label htmlFor="costPrice">
                Preço de custo <span>(opcional)</span>
              </label>
              <div className={styles.priceInput}>
                <span>R$</span>
                <input
                  id="costPrice"
                  name="costPrice"
                  inputMode="decimal"
                  placeholder="0,00"
                />
              </div>
              <span className={styles.hint}>Use vírgula para os centavos.</span>
            </div>

            <div className={`${styles.field} ${styles.fullWidth}`}>
              <label htmlFor="description">
                Descrição <span>(opcional)</span>
              </label>
              <textarea
                id="description"
                name="description"
                maxLength={2000}
                rows={5}
                placeholder="Detalhes, características ou informações relevantes do produto"
              />
              <span className={styles.hint}>Até 2.000 caracteres.</span>
            </div>
          </div>
        </section>

        <section className={styles.card} aria-labelledby="product-image-title">
          <div className={styles.cardHeader}>
            <span className={styles.step}>2</span>
            <div>
              <h2 id="product-image-title">Imagem do produto (obrigatória)</h2>
              <p>Escolha uma foto nítida, com o produto bem enquadrado.</p>
            </div>
          </div>

          <label className={styles.upload} htmlFor="image">
            {imagePreview ? (
              <img src={imagePreview} alt="Prévia da imagem selecionada" />
            ) : (
              <span className={styles.uploadIcon} aria-hidden="true">
                ＋
              </span>
            )}
            <span className={styles.uploadText}>
              <strong>{image ? 'Trocar imagem' : 'Selecionar imagem'}</strong>
              <small>
                {image?.name ?? 'JPEG, PNG ou WebP · máximo de 5 MB'}
              </small>
            </span>
            <input
              id="image"
              name="image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => handleImageChange(event.target.files?.[0])}
            />
          </label>
        </section>

        <div className={styles.actions}>
          <button
            className={styles.submitButton}
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Cadastrando…' : 'Cadastrar produto'}
          </button>
          <button
            className={styles.clearButton}
            type="reset"
            disabled={isSubmitting}
            onClick={() => {
              setImage(undefined);
              setError(undefined);
            }}
          >
            Limpar formulário
          </button>
        </div>
      </form>
    </div>
  );
}
