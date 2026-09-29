import type { RouteObject } from 'react-router';
import { AppLayout } from './components/AppLayout/AppLayout.js';
import { HomePage } from './pages/HomePage/HomePage.js';
import { NotFoundPage } from './pages/NotFoundPage/NotFoundPage.js';
import { ProductRegistrationPage } from './pages/ProductRegistrationPage/ProductRegistrationPage.js';
import { ProductsPage } from './pages/ProductsPage/ProductsPage.js';
import { ROUTE_PATHS } from './routePaths.js';

// Separado do main.tsx para os testes montarem as mesmas rotas com um
// createMemoryRouter, sem depender da URL do navegador.
export const routes: RouteObject[] = [
  {
    path: ROUTE_PATHS.home,
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: ROUTE_PATHS.products, element: <ProductsPage /> },
      {
        path: ROUTE_PATHS.productRegistration,
        element: <ProductRegistrationPage />,
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
