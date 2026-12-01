import { lazy, Suspense } from 'react';
import { Navigate } from 'react-router-dom';
import { HOME_PATH } from '@/config/features';
import { selectIsAuthenticated, useAuthStore } from '@/infrastructure/stores/auth.store';
import { isInstalledApp } from './is-app-shell';

// A landing só serve a visitante: fica fora do chunk principal de quem usa o sistema.
const LandingPage = lazy(() => import('./pages/LandingPage'));

/** Rota '/': visitante vê a landing; logado, app Android e PWA vão direto ao sistema. */
export function RootRoute() {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);

  if (isAuthenticated || isInstalledApp()) {
    return <Navigate to={HOME_PATH} replace />;
  }

  return (
    <Suspense fallback={null}>
      <LandingPage />
    </Suspense>
  );
}
