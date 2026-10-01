import type { RouteObject } from 'react-router';
import { AppLayout } from './presentation/layouts/AppLayout/AppLayout.js';
import { CashRegisterPage } from './presentation/pages/CashRegisterPage/CashRegisterPage.js';
import { DashboardPage } from './presentation/pages/DashboardPage/DashboardPage.js';
import { NotFoundPage } from './presentation/pages/NotFoundPage/NotFoundPage.js';
import { ProductsPage } from './presentation/pages/ProductsPage/ProductsPage.js';
import { ROUTE_PATHS } from './routePaths.js';

export const routes: RouteObject[] = [
  {
    path: ROUTE_PATHS.home,
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: ROUTE_PATHS.products, element: <ProductsPage /> },
      { path: ROUTE_PATHS.cashRegister, element: <CashRegisterPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
