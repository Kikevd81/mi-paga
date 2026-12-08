import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { getCurrentMemberAndFamily } from '../lib/api';

interface ProtectedRouteProps {
  allowedRoles: Array<'owner' | 'parent' | 'child'>;
  children: React.ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const [state, setState] = useState<'loading' | 'unauth' | 'no-family' | 'forbidden' | 'ok'>('loading');
  const [redirectTo, setRedirectTo] = useState('/login');

  useEffect(() => {
    let active = true;
    getCurrentMemberAndFamily()
      .then((res) => {
        if (!active) return;
        if (!res) {
          setState('unauth');
          return;
        }
        if (!res.member || !res.family) {
          setState('no-family');
          return;
        }
        if (!allowedRoles.includes(res.member.role)) {
          setRedirectTo(res.member.role === 'child' ? '/hija' : '/padres');
          setState('forbidden');
          return;
        }
        setState('ok');
      })
      .catch(() => {
        if (active) setState('unauth');
      });
    return () => {
      active = false;
    };
  }, [allowedRoles]);

  if (state === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F6F9] text-sm text-[#6B7280]">
        Cargando sesión...
      </div>
    );
  }
  if (state === 'unauth') return <Navigate to="/login" replace />;
  if (state === 'no-family') return <Navigate to="/crear-familia" replace />;
  if (state === 'forbidden') return <Navigate to={redirectTo} replace />;
  return <>{children}</>;
}
