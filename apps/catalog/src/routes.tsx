import { Navigate, type RouteObject } from 'react-router';
import { AppLayout } from './components/AppLayout/AppLayout.js';
import { CartPage } from './pages/CartPage/CartPage.js';
import { CategoriesPage } from './pages/CategoriesPage/CategoriesPage.js';
import { HomePage } from './pages/HomePage/HomePage.js';
import { NotFoundPage } from './pages/NotFoundPage/NotFoundPage.js';
import { ProductDetailsPage } from './pages/ProductDetailsPage/ProductDetailsPage.js';
import type { AppRouteHandle } from './routeHandle.js';
import { REMOVED_PATHS, ROUTE_PATHS } from './routePaths.js';

// Separado do main.tsx para os testes montarem as mesmas rotas com um
// createMemoryRouter, sem depender da URL do navegador.
export const routes: RouteObject[] = [
  {
    path: ROUTE_PATHS.home,
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: ROUTE_PATHS.categories, element: <CategoriesPage /> },
      { path: ROUTE_PATHS.cart, element: <CartPage /> },
      {
        path: ROUTE_PATHS.productDetails,
        element: <ProductDetailsPage />,
        handle: {
          // Texto do Figma, com o "Do" maiúsculo.
          detailsBarTitle: 'Detalhes Do Produto',
        } satisfies AppRouteHandle,
      },
      // `replace`: o "voltar" do navegador não reabre o endereço antigo.
      ...REMOVED_PATHS.map((path) => ({
        path,
        element: <Navigate to={ROUTE_PATHS.home} replace />,
      })),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
