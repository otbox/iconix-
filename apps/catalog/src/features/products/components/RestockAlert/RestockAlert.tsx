import { BellRing } from 'lucide-react';
import {
  type ChangeEvent,
  type FormEvent,
  useId,
  useRef,
  useState,
} from 'react';
import { Button } from '../../../../components/Button/Button.js';
import { getButtonClassName } from '../../../../components/Button/buttonClassName.js';
import {
  requestRestockAlert,
  type RestockAlertResult,
  validateRestockContact,
} from './restockRequest.js';
import styles from './RestockAlert.module.css';

type RestockAlertProps = {
  productName: string;
  /** Código de referência sem o "#" (ex.: "LJ-4491"). */
  referenceCode: string;
  className?: string;
};

// Cartão "Avise-me quando chegar" do produto esgotado (Figma "Produto
// Indisponível: Casaco de Lã"): o cliente deixa o WhatsApp ou o e-mail para
// ser avisado da reposição. Não existe alerta automático (o backend não tem
// onde guardar o pedido): o pedido vai para o WhatsApp da loja e um
// atendente avisa. Os textos e o botão dizem isso, para o cliente não
// esperar uma notificação que não vem (#263).
export function RestockAlert({
  productName,
  referenceCode,
  className,
}: RestockAlertProps) {
  const titleId = useId();
  const inputId = useId();
  const errorId = useId();
  const whatsAppHintId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [contact, setContact] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RestockAlertResult | null>(null);

  // requestRestockAlert abre o WhatsApp numa aba nova; chamada aqui, dentro
  // do envio do formulário (clique ou Enter), o navegador não bloqueia.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = validateRestockContact(contact);
    if (validationError) {
      setError(validationError);
      setResult(null);
      // Depois de tocar em "Enviar no WhatsApp", o foco volta para o campo, pronto para
      // corrigir; o leitor de tela lê o erro junto (aria-describedby).
      inputRef.current?.focus();
      return;
    }

    setError(null);
    setResult(requestRestockAlert({ productName, referenceCode, contact }));
  }

  function handleContactChange(event: ChangeEvent<HTMLInputElement>) {
    setContact(event.target.value);
    // O link "Abrir o WhatsApp" levaria o contato antigo; sem ele, o cliente
    // toca em "Enviar no WhatsApp" de novo.
    setResult(null);
  }

  const cardClassName = className ? `${styles.card} ${className}` : styles.card;

  return (
    <section aria-labelledby={titleId} className={cardClassName}>
      <div className={styles.header}>
        <span className={styles.icon}>
          <BellRing size={14} />
        </span>
        <h2 id={titleId} className={styles.title}>
          Avise-me quando chegar
        </h2>
      </div>
      <p className={styles.description}>
        Quer saber quando ele voltar ao estoque? Deixe seu WhatsApp ou e-mail e
        mande o pedido para a loja: um atendente avisa você.
      </p>

      {/* noValidate: a validação é a nossa, com a mensagem em português e o
          mesmo visual em todos os navegadores. */}
      <form noValidate onSubmit={handleSubmit} className={styles.form}>
        {/* O Figma só mostra o texto de exemplo, que some ao digitar; o
            rótulo fica para o leitor de tela. */}
        <label htmlFor={inputId} className="visually-hidden">
          WhatsApp ou e-mail
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          name="contato"
          value={contact}
          onChange={handleContactChange}
          placeholder="WhatsApp ou e-mail"
          enterKeyHint="send"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={styles.input}
        />
        <Button
          type="submit"
          className={styles.submit}
          aria-describedby={whatsAppHintId}
        >
          Enviar no WhatsApp
        </Button>
      </form>
      <p id={whatsAppHintId} className={styles.hint}>
        Você vai falar com a loja pelo WhatsApp. O aviso não é automático.
      </p>
      {error && (
        <p id={errorId} role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <p role="status" className={styles.notice}>
        {result?.notice}
      </p>
      {/* Para o caso de o navegador não abrir o WhatsApp sozinho (aba nova
          bloqueada). Fica fora do role="status" para o leitor de tela
          anunciar só o aviso. */}
      {result && (
        <a
          href={result.whatsAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={getButtonClassName('outline', styles.whatsAppLink)}
        >
          Abrir o WhatsApp
        </a>
      )}
    </section>
  );
}
