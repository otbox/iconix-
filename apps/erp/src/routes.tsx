import { Navigate, Outlet, type RouteObject } from 'react-router';
import { AuthProvider } from './application/session/AuthProvider.js';
import { AppLayout } from './presentation/layouts/AppLayout/AppLayout.js';
import { RequireAuth } from './presentation/layouts/RequireAuth/RequireAuth.js';
import { DashboardPage } from './presentation/pages/DashboardPage/DashboardPage.js';
import { LoginPage } from './presentation/pages/LoginPage/LoginPage.js';
import { NotFoundPage } from './presentation/pages/NotFoundPage/NotFoundPage.js';
import { ProductsPage } from './presentation/pages/ProductsPage/ProductsPage.js';
import { StockPage } from './presentation/pages/StockPage/StockPage.js';
import { UNDER_CONSTRUCTION } from './presentation/pages/UnderConstructionPage/underConstructionContent.js';
import { UnderConstructionPage } from './presentation/pages/UnderConstructionPage/UnderConstructionPage.js';
import { REMOVED_CASHIER_PATHS, ROUTE_PATHS } from './routePaths.js';

export const routes: RouteObject[] = [
  {
    // A sessão vale para todas as rotas; só o login fica fora da moldura.
    element: (
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    ),
    children: [
      { path: ROUTE_PATHS.login, element: <LoginPage /> },
      {
        path: ROUTE_PATHS.home,
        element: (
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        ),
        children: [
          { index: true, element: <DashboardPage /> },
          { path: ROUTE_PATHS.products, element: <ProductsPage /> },
          { path: ROUTE_PATHS.stock, element: <StockPage /> },
          {
            path: ROUTE_PATHS.settings,
            element: <UnderConstructionPage {...UNDER_CONSTRUCTION.settings} />,
          },
          ...REMOVED_CASHIER_PATHS.map((path) => ({
            path,
            element: <Navigate to={ROUTE_PATHS.products} replace />,
          })),
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
