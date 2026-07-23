import { Navigate, Outlet } from 'react-router-dom';

import { LoadingSpinner } from '../components/LoadingSpinner';
import { useAuth } from './AuthContext';

export function ProtectedRoute() {
  const { token, booting } = useAuth();

  if (booting) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background">
        <LoadingSpinner label="세션을 확인하고 있습니다." />
      </main>
    );
  }

  return token ? <Outlet /> : <Navigate to="/login" replace />;
}
