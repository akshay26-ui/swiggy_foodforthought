import { ChakraProvider } from '@chakra-ui/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { InstamartThemeWrapper } from './components/InstamartThemeWrapper';
import { useAuth } from './hooks/useAuth';
import { getHomeRouteForRole } from './lib/auth-storage';
import {
  AdminDashboardPage,
  CaptainDashboardPage,
  CaptainScanPage,
  ComponentsDemoPage,
  CreateEventPage,
  EventAnalyticsPage,
  EventDetailPage,
  LandingPage,
  LoginPage,
  OrganiserDashboardPage,
  PantryPage,
  RegisterPage,
  RescueRackPage,
  StudentDashboardPage,
  StudentEventPage,
  ThemePreviewPage,
  VendorDashboardPage,
} from './pages';
import { ColorModeProvider } from './theme/color-mode';
import { campusPulseSystem } from './theme/system';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: false,
    },
  },
});

function RootRedirect() {
  const { user, isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getHomeRouteForRole(user.role)} replace />;
}

export function App() {
  return (
    <ChakraProvider value={campusPulseSystem}>
      <ColorModeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<RootRedirect />} />
                  <Route path="/landing" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/theme-preview" element={<ThemePreviewPage />} />
                  <Route
                    path="/dev/components"
                    element={<ComponentsDemoPage />}
                  />
                  <Route
                    path="/student/events/:shareToken"
                    element={<StudentEventPage />}
                  />

                  <Route
                    element={
                      <ProtectedRoute allowedRoles={['ORGANISER', 'ADMIN']} />
                    }
                  >
                    <Route
                      path="/organiser/events/:id"
                      element={<EventDetailPage />}
                    />
                    <Route
                      path="/organiser/events/:id/analytics"
                      element={<EventAnalyticsPage />}
                    />
                  </Route>

                  <Route
                    element={<ProtectedRoute allowedRoles={['ORGANISER']} />}
                  >
                    <Route
                      path="/organiser"
                      element={<OrganiserDashboardPage />}
                    />
                    <Route
                      path="/organiser/events/new"
                      element={<CreateEventPage />}
                    />
                  </Route>

                  <Route
                    element={<ProtectedRoute allowedRoles={['STUDENT']} />}
                  >
                    <Route path="/student" element={<StudentDashboardPage />} />
                  </Route>

                  <Route
                    element={<ProtectedRoute allowedRoles={['CAPTAIN']} />}
                  >
                    <Route path="/captain" element={<CaptainDashboardPage />} />
                    <Route path="/captain/scan" element={<CaptainScanPage />} />
                  </Route>

                  <Route element={<ProtectedRoute allowedRoles={['VENDOR']} />}>
                    <Route path="/vendor" element={<VendorDashboardPage />} />
                  </Route>

                  <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
                    <Route path="/admin" element={<AdminDashboardPage />} />
                  </Route>

                  <Route
                    element={
                      <ProtectedRoute
                        allowedRoles={['PANTRY_MANAGER', 'ORGANISER', 'ADMIN']}
                      />
                    }
                  >
                    <Route
                      path="/pantry"
                      element={
                        <InstamartThemeWrapper>
                          <PantryPage />
                        </InstamartThemeWrapper>
                      }
                    />
                    <Route
                      path="/pantry/:groupId"
                      element={
                        <InstamartThemeWrapper>
                          <PantryPage />
                        </InstamartThemeWrapper>
                      }
                    />
                  </Route>

                  <Route
                    element={
                      <ProtectedRoute
                        allowedRoles={[
                          'STUDENT',
                          'ORGANISER',
                          'CAPTAIN',
                          'ADMIN',
                        ]}
                      />
                    }
                  >
                    <Route path="/rescue-rack" element={<RescueRackPage />} />
                  </Route>

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </QueryClientProvider>
      </ColorModeProvider>
    </ChakraProvider>
  );
}
