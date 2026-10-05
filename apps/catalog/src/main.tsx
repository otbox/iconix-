import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import '@fontsource-variable/plus-jakarta-sans';
// Itálico só para a mensagem pronta da folha "Iniciar Atendimento". O
// navegador só baixa a fonte quando aparece um texto em itálico.
import '@fontsource-variable/plus-jakarta-sans/wght-italic.css';
import './index.css';
import { routes } from './routes.js';

const router = createBrowserRouter(routes);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
