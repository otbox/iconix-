import { createBrowserRouter } from 'react-router';
import { routes } from './routes.js';

// O Vite entrega o base com barra final ("/erp/"); o React Router quer o
// basename sem ela ("/erp"). Em dev o base é "/", que continua "/".
export function getRouterBasename(baseUrl: string): string {
  return baseUrl.length > 1 ? baseUrl.replace(/\/$/, '') : baseUrl;
}

export function createAppRouter() {
  return createBrowserRouter(routes, {
    basename: getRouterBasename(import.meta.env.BASE_URL),
  });
}
