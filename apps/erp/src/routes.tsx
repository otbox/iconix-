import { Navigate, type RouteObject } from 'react-router';
import { AppLayout } from './presentation/layouts/AppLayout/AppLayout.js';
import { DashboardPage } from './presentation/pages/DashboardPage/DashboardPage.js';
import { NotFoundPage } from './presentation/pages/NotFoundPage/NotFoundPage.js';
import { ProductsPage } from './presentation/pages/ProductsPage/ProductsPage.js';
import { StockPage } from './presentation/pages/StockPage/StockPage.js';
import { UNDER_CONSTRUCTION } from './presentation/pages/UnderConstructionPage/underConstructionContent.js';
import { UnderConstructionPage } from './presentation/pages/UnderConstructionPage/UnderConstructionPage.js';
import { REMOVED_CASHIER_PATHS, ROUTE_PATHS } from './routePaths.js';

export const routes: RouteObject[] = [
  {
    path: ROUTE_PATHS.home,
    element: <AppLayout />,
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
];
