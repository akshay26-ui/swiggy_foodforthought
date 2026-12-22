import type {
  AuthResponse,
  LoginRequest,
  MeResponse,
  PublicUser,
  RegisterRequest,
} from '@campuspulse/shared';
import bcrypt from 'bcryptjs';
import { AppError } from '../../utils/errors.js';
import type { AuthRepository, SafeUserRecord } from './auth.repository.js';
import { JWT_EXPIRES_IN, signAccessToken } from './jwt.js';

const BCRYPT_ROUNDS = 10;

export function toPublicUser(user: SafeUserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    campus: user.campus,
    createdAt: user.createdAt.toISOString(),
  };
}

export interface AuthService {
  register(input: RegisterRequest): Promise<AuthResponse>;
  login(input: LoginRequest): Promise<AuthResponse>;
  getMe(userId: string): Promise<MeResponse>;
}

export interface AuthServiceDeps {
  repository: AuthRepository;
  jwtSecret: string;
}

export function createAuthService(deps: AuthServiceDeps): AuthService {
  return {
    async register(input: RegisterRequest): Promise<AuthResponse> {
      const normalizedEmail = input.email.trim().toLowerCase();
      const existing =
        await deps.repository.findByEmailWithPassword(normalizedEmail);

      if (existing) {
        throw new AppError(
          409,
          'EMAIL_TAKEN',
          'An account with this email already exists',
        );
      }

      const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
      const created = await deps.repository.createStudent({
        name: input.name.trim(),
        email: normalizedEmail,
        passwordHash,
        campus: input.campus ?? null,
      });

      const user = toPublicUser(created);
      const token = signAccessToken(user, deps.jwtSecret);

      return {
        token,
        expiresIn: JWT_EXPIRES_IN,
        user,
      };
    },

    async login(input: LoginRequest): Promise<AuthResponse> {
      const normalizedEmail = input.email.trim().toLowerCase();
      const record =
        await deps.repository.findByEmailWithPassword(normalizedEmail);

      if (!record) {
        throw new AppError(
          401,
          'INVALID_CREDENTIALS',
          'Invalid email or password',
        );
      }

      const matches = await bcrypt.compare(input.password, record.passwordHash);
      if (!matches) {
        throw new AppError(
          401,
          'INVALID_CREDENTIALS',
          'Invalid email or password',
        );
      }

      const { passwordHash: _passwordHash, ...safeUser } = record;
      const user = toPublicUser(safeUser);
      const token = signAccessToken(user, deps.jwtSecret);

      return {
        token,
        expiresIn: JWT_EXPIRES_IN,
        user,
      };
    },

    async getMe(userId: string): Promise<MeResponse> {
      const record = await deps.repository.findPublicById(userId);
      if (!record) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }

      return { user: toPublicUser(record) };
    },
  };
}
