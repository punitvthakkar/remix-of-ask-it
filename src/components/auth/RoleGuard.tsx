import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { AppRole } from '@/types/database';
import { Loader2 } from 'lucide-react';

interface RoleGuardProps {
  children: React.ReactNode;
  allowedRoles?: AppRole[];
  requireAuth?: boolean;
  redirectTo?: string;
}

export function RoleGuard({
  children,
  allowedRoles,
  requireAuth = true,
  redirectTo = '/login',
}: RoleGuardProps) {
  const { user, profile, roles, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (requireAuth && !user) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  // Special guard for onboarding route: redirect fully-onboarded users away
  const isOnboardingRoute = location.pathname === '/onboarding';
  const isFullyOnboarded = profile?.organization_id && roles.length > 0;
  
  if (isOnboardingRoute && isFullyOnboarded) {
    // User is already onboarded, redirect to their dashboard
    if (roles.includes('ir_admin') || roles.includes('ir_member')) {
      return <Navigate to="/ir" replace />;
    } else if (roles.includes('executive')) {
      return <Navigate to="/exec" replace />;
    }
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const hasAllowedRole = allowedRoles.some(role => roles.includes(role));
    if (!hasAllowedRole) {
      // Redirect to appropriate dashboard based on user's actual role
      if (roles.includes('ir_admin') || roles.includes('ir_member')) {
        return <Navigate to="/ir" replace />;
      } else if (roles.includes('executive')) {
        return <Navigate to="/exec" replace />;
      } else {
        return <Navigate to="/login" replace />;
      }
    }
  }

  return <>{children}</>;
}
