import type { UserRole } from '@campuspulse/shared';
import { Box, Spinner, Text } from '@chakra-ui/react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getHomeRouteForRole } from '../lib/auth-storage';

export interface ProtectedRouteProps {
  allowedRoles: readonly UserRole[];
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { user, isLoading, isAuthenticated } = useAuth();

  if (isLoading) {
    return (
      <Box py={16} textAlign="center">
        <Spinner color="accent.solid" size="lg" mb={3} />
        <Text color="fg.muted" fontSize="sm">
          Checking session...
        </Text>
      </Box>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }

  return <Outlet />;
}
