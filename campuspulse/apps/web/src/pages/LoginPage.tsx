import { LoginRequestSchema, type LoginRequest } from '@campuspulse/shared';
import {
  Badge,
  Box,
  Button,
  Field,
  Flex,
  Heading,
  Input,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  Link as RouterLink,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { SimulatedBadge } from '../components/SimulatedBadge';
import { useLoginMutation } from '../hooks/useApiQueries';
import { ApiClientError } from '../lib/api-client';
import { getHomeRouteForRole } from '../lib/auth-storage';
import { DEMO_ACCOUNTS, type DemoAccount } from '../lib/demo-accounts';
import { colors } from '../theme/tokens';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const loginMutation = useLoginMutation();

  const rawNext = searchParams.get('next');
  const safeNext =
    rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//')
      ? rawNext
      : null;

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginRequest>({
    resolver: zodResolver(LoginRequestSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = (data: LoginRequest) => {
    loginMutation.reset();
    loginMutation.mutate(data, {
      onSuccess: (session) => {
        navigate(safeNext ?? getHomeRouteForRole(session.user.role), {
          replace: true,
        });
      },
    });
  };

  const handleFillDemoAccount = (account: DemoAccount) => {
    loginMutation.reset();
    setValue('email', account.email, {
      shouldValidate: true,
      shouldDirty: true,
    });
    setValue('password', account.password, {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  const serverError =
    loginMutation.error instanceof ApiClientError
      ? loginMutation.error.message
      : loginMutation.error
        ? 'Unable to sign in. Please try again.'
        : null;

  return (
    <SimpleGrid
      columns={{ base: 1, lg: 2 }}
      gap={6}
      maxW="4xl"
      mx="auto"
      mt={{ base: 4, md: 10 }}
      alignItems="start"
    >
      <Box
        p={{ base: 5, sm: 8 }}
        bg="bg.surface"
        border="1px solid"
        borderColor="border.subtle"
        borderRadius="xl"
      >
        <Heading as="h1" size="lg" mb={1}>
          Sign in to CampusPulse
        </Heading>
        <Text color="fg.muted" fontSize="sm" mb={6}>
          Use your campus account to access your dashboard.
        </Text>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack gap={4}>
            <Field.Root invalid={Boolean(errors.email)}>
              <Field.Label fontSize="sm">Email</Field.Label>
              <Input
                type="email"
                autoComplete="email"
                placeholder="organiser@campuspulse.demo"
                bg="bg.elevated"
                borderColor="border.subtle"
                {...register('email')}
              />
              {errors.email?.message && (
                <Field.ErrorText>{errors.email.message}</Field.ErrorText>
              )}
            </Field.Root>

            <Field.Root invalid={Boolean(errors.password)}>
              <Field.Label fontSize="sm">Password</Field.Label>
              <Input
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                bg="bg.elevated"
                borderColor="border.subtle"
                {...register('password')}
              />
              {errors.password?.message && (
                <Field.ErrorText>{errors.password.message}</Field.ErrorText>
              )}
            </Field.Root>

            {serverError && (
              <Box
                role="alert"
                p={3}
                borderRadius="md"
                bg="rgba(239, 68, 68, 0.14)"
                border="1px solid"
                borderColor="rgba(239, 68, 68, 0.4)"
              >
                <Text color="red.200" fontSize="sm">
                  {serverError}
                </Text>
              </Box>
            )}

            <Button
              type="submit"
              bg="accent.solid"
              color="fg.onBrand"
              _hover={{ bg: 'accent.hover' }}
              loading={loginMutation.isPending}
            >
              Login
            </Button>
          </Stack>
        </form>

        <Text mt={6} fontSize="sm" color="fg.muted" textAlign="center">
          New student?{' '}
          <RouterLink
            to={
              safeNext
                ? `/register?next=${encodeURIComponent(safeNext)}`
                : '/register'
            }
            style={{ color: colors.brand.orange, textDecoration: 'underline' }}
          >
            Create an account
          </RouterLink>
        </Text>
      </Box>

      <Box
        p={6}
        bg="bg.surface"
        border="1px solid"
        borderColor="border.subtle"
        borderRadius="xl"
      >
        <Flex align="center" justify="space-between" gap={2} mb={2}>
          <Heading size="md">Demo accounts</Heading>
          <SimulatedBadge label="DEMO ONLY" />
        </Flex>
        <Text color="fg.muted" fontSize="sm" mb={5}>
          Click any seeded role below to auto-fill credentials (password:{' '}
          <Text as="span" color="fg.default" fontWeight="medium">
            demo1234
          </Text>
          ).
        </Text>

        <Stack gap={3}>
          {DEMO_ACCOUNTS.map((account) => (
            <Flex
              key={account.role}
              align="center"
              justify="space-between"
              gap={3}
              p={3.5}
              bg="bg.elevated"
              border="1px solid"
              borderColor="border.subtle"
              borderRadius="lg"
            >
              <Box minW={0}>
                <Flex align="center" gap={2} mb={0.5} flexWrap="wrap">
                  <Badge
                    bg="accent.subtle"
                    color="pulse.300"
                    fontSize="2xs"
                    px={2}
                    py={0.5}
                    borderRadius="full"
                  >
                    {account.role}
                  </Badge>
                  <Text fontSize="sm" fontWeight="medium" truncate>
                    {account.label}
                  </Text>
                </Flex>
                <Text fontSize="xs" color="fg.muted" truncate>
                  {account.email}
                </Text>
              </Box>
              <Button
                size="xs"
                variant="outline"
                borderColor="pulse.600"
                color="pulse.300"
                _hover={{ bg: 'accent.subtle' }}
                flexShrink={0}
                onClick={() => handleFillDemoAccount(account)}
              >
                Fill
              </Button>
            </Flex>
          ))}
        </Stack>

        <Text fontSize="xs" color="fg.muted" mt={4}>
          Demo only — these accounts exist only after running the database seed
          script. A VENDOR login account is not yet seeded.
        </Text>
      </Box>
    </SimpleGrid>
  );
}
