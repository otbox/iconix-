import { type FormEvent, useId, useRef, useState } from 'react';
import { type Location, Navigate, useLocation } from 'react-router';
import { useAuth } from '../../../application/session/authContext.js';
import {
  hasBackendStatus,
  HTTP_STATUS,
} from '../../../infrastructure/api/backendApi.js';
import { ROUTE_PATHS } from '../../../routePaths.js';
import { Button } from '../../components/Button/Button.js';
import { SessionLoading } from '../../components/SessionLoading/SessionLoading.js';
import styles from './LoginPage.module.css';

const MESSAGES = {
  missingFields: 'Informe o e-mail e a senha.',
  invalidCredentials: 'E-mail ou senha incorretos.',
  invalidEmail: 'Informe um e-mail válido.',
  connectionFailed:
    'Não foi possível conectar ao servidor. Tente de novo em instantes.',
} as const;

function describeLoginError(error: unknown): string {
  if (hasBackendStatus(error, HTTP_STATUS.UNAUTHORIZED)) {
    return MESSAGES.invalidCredentials;
  }
  if (hasBackendStatus(error, HTTP_STATUS.BAD_REQUEST)) {
    return MESSAGES.invalidEmail;
  }
  return MESSAGES.connectionFailed;
}

// Página que a pessoa tentou abrir antes do login (veja RequireAuth); sem
// ela, o Início.
function readRedirectTarget(state: unknown): string {
  const from = (state as { from?: Location } | null)?.from;
  if (!from || from.pathname === ROUTE_PATHS.login) return ROUTE_PATHS.home;
  return `${from.pathname}${from.search}${from.hash}`;
}

export function LoginPage() {
  const auth = useAuth();
  const location = useLocation();
  const emailId = useId();
  const passwordId = useId();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // O ERP abriu sem falar com o backend: avisa até a primeira tentativa.
  const message =
    error ??
    (auth.connectionFailed && !hasSubmitted ? MESSAGES.connectionFailed : null);

  if (auth.status === 'checking') return <SessionLoading />;
  // Já logado (ou acabou de entrar): segue para a página pedida.
  if (auth.status === 'authenticated') {
    return <Navigate to={readRedirectTarget(location.state)} replace />;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setHasSubmitted(true);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError(MESSAGES.missingFields);
      (trimmedEmail ? passwordRef : emailRef).current?.focus();
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await auth.login(trimmedEmail, password);
    } catch (err) {
      setError(describeLoginError(err));
      setSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.brand}>
          <span className={styles.brandName}>Loja ES</span>
          <span className={styles.brandSub}>Gestão da loja</span>
        </div>

        <h1 className={styles.title}>Entrar</h1>
        <p className={styles.subtitle}>
          Use o e-mail e a senha do administrador da loja.
        </p>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {message && (
            <p className={styles.error} role="alert">
              {message}
            </p>
          )}

          <div className={styles.field}>
            <label className={styles.label} htmlFor={emailId}>
              E-mail
            </label>
            <input
              ref={emailRef}
              id={emailId}
              className={styles.input}
              type="email"
              autoComplete="username"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={error === MESSAGES.missingFields && !email.trim()}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor={passwordId}>
              Senha
            </label>
            <input
              ref={passwordRef}
              id={passwordId}
              className={styles.input}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={error === MESSAGES.missingFields && !password}
            />
          </div>

          <Button type="submit" className={styles.submit} disabled={submitting}>
            {submitting ? 'Entrando…' : 'Entrar'}
          </Button>
        </form>
      </div>
    </main>
  );
}
