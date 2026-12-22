import {
  RegisterRequestSchema,
  type RegisterRequest,
} from '@campuspulse/shared';
import {
  Box,
  Button,
  Field,
  Heading,
  Input,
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
import { useRegisterMutation } from '../hooks/useApiQueries';
import { ApiClientError } from '../lib/api-client';
import { getHomeRouteForRole } from '../lib/auth-storage';
import { colors } from '../theme/tokens';

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const registerMutation = useRegisterMutation();

  const rawNext = searchParams.get('next');
  const safeNext =
    rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//')
      ? rawNext
      : null;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterRequest>({
    resolver: zodResolver(RegisterRequestSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      campus: null,
    },
  });

  const onSubmit = (data: RegisterRequest) => {
    registerMutation.reset();
    registerMutation.mutate(
      {
        name: data.name,
        email: data.email,
        password: data.password,
        campus: data.campus?.trim() || null,
      },
      {
        onSuccess: (session) => {
          navigate(safeNext ?? getHomeRouteForRole(session.user.role), {
            replace: true,
          });
        },
      },
    );
  };

  const serverError =
    registerMutation.error instanceof ApiClientError
      ? registerMutation.error.message
      : registerMutation.error
        ? 'Unable to register. Please try again.'
        : null;

  return (
    <Box
      maxW="md"
      mx="auto"
      mt={{ base: 4, md: 10 }}
      p={{ base: 5, sm: 8 }}
      bg="bg.surface"
      border="1px solid"
      borderColor="border.subtle"
      borderRadius="xl"
    >
      <Heading as="h1" size="lg" mb={1}>
        Student Registration
      </Heading>
      <Text color="fg.muted" fontSize="sm" mb={6}>
        New accounts are created with the STUDENT role.
      </Text>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack gap={4}>
          <Field.Root invalid={Boolean(errors.name)}>
            <Field.Label fontSize="sm">Full Name</Field.Label>
            <Input
              autoComplete="name"
              placeholder="Priya Nair"
              bg="bg.elevated"
              borderColor="border.subtle"
              {...register('name')}
            />
            {errors.name?.message && (
              <Field.ErrorText>{errors.name.message}</Field.ErrorText>
            )}
          </Field.Root>

          <Field.Root invalid={Boolean(errors.email)}>
            <Field.Label fontSize="sm">Email</Field.Label>
            <Input
              type="email"
              autoComplete="email"
              placeholder="priya@campus.edu"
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
              autoComplete="new-password"
              placeholder="Minimum 8 characters"
              bg="bg.elevated"
              borderColor="border.subtle"
              {...register('password')}
            />
            {errors.password?.message ? (
              <Field.ErrorText>{errors.password.message}</Field.ErrorText>
            ) : (
              <Field.HelperText fontSize="xs" color="fg.muted">
                Must be at least 8 characters.
              </Field.HelperText>
            )}
          </Field.Root>

          <Field.Root invalid={Boolean(errors.campus)}>
            <Field.Label fontSize="sm">Campus (optional)</Field.Label>
            <Input
              placeholder="Main Campus"
              bg="bg.elevated"
              borderColor="border.subtle"
              {...register('campus', {
                setValueAs: (value: string) =>
                  typeof value === 'string' && value.trim() === ''
                    ? null
                    : value,
              })}
            />
            {errors.campus?.message && (
              <Field.ErrorText>{errors.campus.message}</Field.ErrorText>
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
            loading={registerMutation.isPending}
          >
            Create Account
          </Button>
        </Stack>
      </form>

      <Text mt={6} fontSize="sm" color="fg.muted" textAlign="center">
        Already have an account?{' '}
        <RouterLink
          to="/login"
          style={{ color: colors.brand.orange, textDecoration: 'underline' }}
        >
          Sign in
        </RouterLink>
      </Text>
    </Box>
  );
}
