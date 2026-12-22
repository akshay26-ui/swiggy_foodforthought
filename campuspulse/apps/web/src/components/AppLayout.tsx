import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Menu,
  Portal,
  Text,
} from '@chakra-ui/react';
import { useState } from 'react';
import {
  Link as RouterLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { getHomeRouteForRole } from '../lib/auth-storage';
import { useColorMode } from '../theme/color-mode';
import { HowDemoWorksModal } from './HowDemoWorksModal';
import {
  getNavItemsForRole,
  getRoleDisplayLabel,
  getUserInitials,
} from './nav-config';
import { CloseIcon, MoonIcon, NavIcon, SunIcon } from './NavIcons';
import { SimulatedBadge } from './SimulatedBadge';

const DEMO_BANNER_TEXT =
  'Demo mode: payments, vendor bids, Swiggy orders and Instamart checkout are simulated.';

export function AppLayout() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { colorMode, toggleColorMode } = useColorMode();
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  // React state only: dismissing hides the banner for this page session and
  // reappears automatically on reload.
  const [bannerDismissed, setBannerDismissed] = useState(false);

  useDocumentTitle(location.pathname);

  const navItems = isAuthenticated && user ? getNavItemsForRole(user.role) : [];
  const showBottomNav = navItems.length > 0;
  const brandHref = user ? getHomeRouteForRole(user.role) : '/login';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <Box minH="100vh" bg="bg.canvas" color="fg.default">
      <a href="#main-content" className="cp-skip-link">
        Skip to main content
      </a>

      {/* Top Bar (64px, bg.canvas, 1px bottom border) */}
      <Box
        as="header"
        h="64px"
        bg="bg.canvas"
        borderBottom="1px solid"
        borderColor="border.subtle"
      >
        <Flex
          h="100%"
          maxW="1200px"
          mx="auto"
          px={{ base: 4, lg: 6 }}
          align="center"
          justify="space-between"
          gap={4}
        >
          {/* Left: Wordmark with small orange pill logo mark */}
          <RouterLink
            to={brandHref}
            style={{ textDecoration: 'none', flexShrink: 0 }}
            aria-label="CampusPulse home"
          >
            <HStack gap={2}>
              <Box
                w="22px"
                h="10px"
                borderRadius="full"
                bg="accent.solid"
                flexShrink={0}
                aria-hidden="true"
              />
              <Text
                fontWeight="700"
                fontSize="lg"
                letterSpacing="-0.02em"
                color="fg.default"
                whiteSpace="nowrap"
              >
                CampusPulse
              </Text>
            </HStack>
          </RouterLink>

          {/* Centre (Desktop >= 900px): Role-specific nav links */}
          {navItems.length > 0 && (
            <Flex
              as="nav"
              aria-label="Primary"
              display={{ base: 'none', lg: 'flex' }}
              h="100%"
              align="stretch"
              gap={6}
            >
              {navItems.map((item) => {
                const active = item.isActive(location.pathname);
                return (
                  <RouterLink
                    key={item.id}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      height: '100%',
                      textDecoration: 'none',
                    }}
                  >
                    <Flex
                      as="span"
                      h="100%"
                      align="center"
                      fontSize="sm"
                      fontWeight={active ? '700' : '500'}
                      color={active ? 'fg.default' : 'fg.muted'}
                      borderBottom="3px solid"
                      borderColor={active ? 'accent.solid' : 'transparent'}
                      whiteSpace="nowrap"
                    >
                      {item.label}
                    </Flex>
                  </RouterLink>
                );
              })}
            </Flex>
          )}

          {/* Right (Desktop >= 900px): Role chip, profile menu, dark-mode toggle */}
          <HStack gap={3} display={{ base: 'none', lg: 'flex' }} flexShrink={0}>
            {isAuthenticated && user ? (
              <>
                <Badge
                  bg="chip.roleBg"
                  color="chip.roleFg"
                  borderRadius="full"
                  px={3}
                  py={1}
                  fontSize="xs"
                  fontWeight="700"
                  letterSpacing="0.02em"
                  whiteSpace="nowrap"
                >
                  {getRoleDisplayLabel(user.role)}
                </Badge>

                <Menu.Root positioning={{ placement: 'bottom-end' }}>
                  <Menu.Trigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      p={1}
                      borderRadius="full"
                      minW="36px"
                      h="36px"
                      aria-label={`Open profile menu for ${user.name}`}
                    >
                      <Flex
                        w="32px"
                        h="32px"
                        borderRadius="full"
                        bg="bg.elevated"
                        border="1px solid"
                        borderColor="border.subtle"
                        color="fg.default"
                        align="center"
                        justify="center"
                        fontSize="xs"
                        fontWeight="700"
                      >
                        {getUserInitials(user.name)}
                      </Flex>
                    </Button>
                  </Menu.Trigger>
                  <Portal>
                    <Menu.Positioner>
                      <Menu.Content
                        bg="bg.card"
                        border="1px solid"
                        borderColor="border.subtle"
                        borderRadius="md"
                        boxShadow="soft"
                        minW="210px"
                        p={1.5}
                      >
                        <Box
                          px={2.5}
                          py={2}
                          borderBottom="1px solid"
                          borderColor="border.subtle"
                          mb={1}
                        >
                          <Text
                            fontSize="sm"
                            fontWeight="700"
                            color="fg.default"
                          >
                            {user.name}
                          </Text>
                          <Text fontSize="xs" color="fg.muted" truncate>
                            {user.email}
                          </Text>
                        </Box>
                        <Menu.Item
                          value="demo-guide"
                          color="fg.default"
                          borderRadius="md"
                          px={2.5}
                          py={2}
                          fontSize="sm"
                          cursor="pointer"
                          onClick={() => setDemoModalOpen(true)}
                        >
                          How this demo works
                        </Menu.Item>
                        <Menu.Item
                          value="logout"
                          color="status.dangerFg"
                          borderRadius="md"
                          px={2.5}
                          py={2}
                          fontSize="sm"
                          fontWeight="600"
                          cursor="pointer"
                          onClick={handleLogout}
                        >
                          Logout
                        </Menu.Item>
                      </Menu.Content>
                    </Menu.Positioner>
                  </Portal>
                </Menu.Root>
              </>
            ) : (
              <HStack gap={2}>
                <RouterLink to="/login" style={{ textDecoration: 'none' }}>
                  <Button size="sm" variant="ghost" color="fg.default">
                    Login
                  </Button>
                </RouterLink>
                <RouterLink to="/register" style={{ textDecoration: 'none' }}>
                  <Button size="sm" bg="accent.solid" color="fg.onBrand">
                    Register
                  </Button>
                </RouterLink>
              </HStack>
            )}

            <Button
              size="sm"
              variant="outline"
              borderColor="border.subtle"
              color="fg.default"
              px={2.5}
              onClick={toggleColorMode}
              aria-label={`Switch to ${colorMode === 'dark' ? 'light' : 'dark'} mode`}
            >
              {colorMode === 'dark' ? <SunIcon /> : <MoonIcon />}
            </Button>
          </HStack>

          {/* Right (Mobile < 900px): Profile avatar only */}
          <Box display={{ base: 'flex', lg: 'none' }} flexShrink={0}>
            <Menu.Root positioning={{ placement: 'bottom-end' }}>
              <Menu.Trigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  p={0}
                  borderRadius="full"
                  minW="36px"
                  h="36px"
                  aria-label={
                    user
                      ? `Open profile menu for ${user.name}`
                      : 'Open account menu'
                  }
                >
                  <Flex
                    w="34px"
                    h="34px"
                    borderRadius="full"
                    bg={isAuthenticated ? 'chip.roleBg' : 'bg.elevated'}
                    border="1px solid"
                    borderColor="border.subtle"
                    color={isAuthenticated ? 'chip.roleFg' : 'fg.default'}
                    align="center"
                    justify="center"
                    fontSize="xs"
                    fontWeight="700"
                  >
                    {user ? getUserInitials(user.name) : '?'}
                  </Flex>
                </Button>
              </Menu.Trigger>
              <Portal>
                <Menu.Positioner>
                  <Menu.Content
                    bg="bg.card"
                    border="1px solid"
                    borderColor="border.subtle"
                    borderRadius="md"
                    boxShadow="soft"
                    minW="220px"
                    p={1.5}
                  >
                    {isAuthenticated && user ? (
                      <>
                        <Box
                          px={2.5}
                          py={2}
                          borderBottom="1px solid"
                          borderColor="border.subtle"
                          mb={1}
                        >
                          <Text
                            fontSize="sm"
                            fontWeight="700"
                            color="fg.default"
                          >
                            {user.name}
                          </Text>
                          <Text
                            fontSize="xs"
                            color="fg.muted"
                            truncate
                            mb={1.5}
                          >
                            {user.email}
                          </Text>
                          <Badge
                            bg="chip.roleBg"
                            color="chip.roleFg"
                            borderRadius="full"
                            px={2.5}
                            py={0.5}
                            fontSize="2xs"
                            fontWeight="700"
                          >
                            {getRoleDisplayLabel(user.role)}
                          </Badge>
                        </Box>
                        <Menu.Item
                          value="color-mode"
                          color="fg.default"
                          borderRadius="md"
                          px={2.5}
                          py={2}
                          fontSize="sm"
                          cursor="pointer"
                          onClick={toggleColorMode}
                        >
                          Switch to {colorMode === 'dark' ? 'light' : 'dark'}{' '}
                          mode
                        </Menu.Item>
                        <Menu.Item
                          value="demo-guide"
                          color="fg.default"
                          borderRadius="md"
                          px={2.5}
                          py={2}
                          fontSize="sm"
                          cursor="pointer"
                          onClick={() => setDemoModalOpen(true)}
                        >
                          How this demo works
                        </Menu.Item>
                        <Menu.Item
                          value="logout"
                          color="status.dangerFg"
                          borderRadius="md"
                          px={2.5}
                          py={2}
                          fontSize="sm"
                          fontWeight="600"
                          cursor="pointer"
                          onClick={handleLogout}
                        >
                          Logout
                        </Menu.Item>
                      </>
                    ) : (
                      <>
                        <Menu.Item
                          value="login"
                          color="fg.default"
                          borderRadius="md"
                          px={2.5}
                          py={2}
                          fontSize="sm"
                          cursor="pointer"
                          onClick={() => navigate('/login')}
                        >
                          Login
                        </Menu.Item>
                        <Menu.Item
                          value="register"
                          color="fg.default"
                          borderRadius="md"
                          px={2.5}
                          py={2}
                          fontSize="sm"
                          cursor="pointer"
                          onClick={() => navigate('/register')}
                        >
                          Register
                        </Menu.Item>
                        <Menu.Item
                          value="color-mode"
                          color="fg.default"
                          borderRadius="md"
                          px={2.5}
                          py={2}
                          fontSize="sm"
                          cursor="pointer"
                          onClick={toggleColorMode}
                        >
                          Switch to {colorMode === 'dark' ? 'light' : 'dark'}{' '}
                          mode
                        </Menu.Item>
                        <Menu.Item
                          value="demo-guide"
                          color="fg.default"
                          borderRadius="md"
                          px={2.5}
                          py={2}
                          fontSize="sm"
                          cursor="pointer"
                          onClick={() => setDemoModalOpen(true)}
                        >
                          How this demo works
                        </Menu.Item>
                      </>
                    )}
                  </Menu.Content>
                </Menu.Positioner>
              </Portal>
            </Menu.Root>
          </Box>
        </Flex>
      </Box>

      {/* Persistent Simulated Banner directly under top bar */}
      {!bannerDismissed && (
        <Box
          role="region"
          aria-label="Simulated mode notice"
          w="100%"
          bg="banner.demoBg"
          borderBottom="1px solid"
          borderColor="banner.demoBorder"
          color="fg.default"
        >
          <Flex
            maxW="1200px"
            mx="auto"
            px={{ base: 4, lg: 6 }}
            py={2}
            align="center"
            justify="space-between"
            gap={3}
          >
            <Flex align="center" gap={2.5} flexWrap="wrap" minW={0}>
              <SimulatedBadge />
              <Text fontSize="xs" color="fg.default" lineHeight="1.4">
                {DEMO_BANNER_TEXT}
              </Text>
              <Button
                variant="plain"
                size="xs"
                color="fg.link"
                fontWeight="600"
                textDecoration="underline"
                h="auto"
                minH="auto"
                px={0}
                onClick={() => setDemoModalOpen(true)}
              >
                How this demo works
              </Button>
            </Flex>
            <Button
              variant="ghost"
              size="xs"
              color="fg.default"
              p={1}
              minW="28px"
              h="28px"
              flexShrink={0}
              aria-label="Dismiss demo mode banner"
              onClick={() => setBannerDismissed(true)}
            >
              <CloseIcon />
            </Button>
          </Flex>
        </Box>
      )}

      {/* Main Content (max width 1200px, centred, 16px mobile / 24px desktop gutter) */}
      <Box
        as="main"
        id="main-content"
        tabIndex={-1}
        w="100%"
        maxW="1200px"
        mx="auto"
        px={{ base: 4, lg: 6 }}
        pt={{ base: 5, lg: 8 }}
        pb={{ base: showBottomNav ? '88px' : 6, lg: 10 }}
      >
        <Outlet />
      </Box>

      {/* Mobile (< 900px) Bottom Navigation Bar (4 items max) */}
      {showBottomNav && (
        <Box
          as="nav"
          aria-label="Mobile primary"
          display={{ base: 'flex', lg: 'none' }}
          position="fixed"
          bottom={0}
          left={0}
          right={0}
          zIndex={40}
          bg="bg.canvas"
          borderTop="1px solid"
          borderColor="border.subtle"
          h="64px"
        >
          {navItems.map((item) => {
            const active = item.isActive(location.pathname);
            return (
              <RouterLink
                key={item.id}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                style={{
                  flex: 1,
                  display: 'flex',
                  textDecoration: 'none',
                  minWidth: 0,
                }}
              >
                <Flex
                  as="span"
                  w="100%"
                  h="100%"
                  direction="column"
                  align="center"
                  justify="center"
                  gap={1}
                  borderTop="3px solid"
                  borderColor={active ? 'accent.solid' : 'transparent'}
                  color={active ? 'accent.solid' : 'fg.muted'}
                >
                  <NavIcon name={item.icon} size={20} filled={active} />
                  <Text
                    fontSize="2xs"
                    fontWeight={active ? '700' : '500'}
                    color={active ? 'fg.default' : 'fg.muted'}
                    lineHeight="1"
                    truncate
                    maxW="100%"
                    px={1}
                  >
                    {item.label}
                  </Text>
                </Flex>
              </RouterLink>
            );
          })}
        </Box>
      )}

      <HowDemoWorksModal open={demoModalOpen} onOpenChange={setDemoModalOpen} />
    </Box>
  );
}
