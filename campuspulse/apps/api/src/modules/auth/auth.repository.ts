import type { UserRole } from '@campuspulse/shared';
import { eq } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import { users } from '../../db/schema/index.js';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  campus: string | null;
  createdAt: Date;
}

export type SafeUserRecord = Omit<UserRecord, 'passwordHash'>;

export interface CreateStudentRecordInput {
  name: string;
  email: string;
  passwordHash: string;
  campus: string | null;
}

export interface AuthRepository {
  findByEmailWithPassword(email: string): Promise<UserRecord | null>;
  findPublicById(id: string): Promise<SafeUserRecord | null>;
  createStudent(input: CreateStudentRecordInput): Promise<SafeUserRecord>;
}

const publicUserColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  campus: users.campus,
  createdAt: users.createdAt,
};

export function createDrizzleAuthRepository(
  database: typeof defaultDb,
): AuthRepository {
  return {
    async findByEmailWithPassword(email: string): Promise<UserRecord | null> {
      const [row] = await database
        .select({
          ...publicUserColumns,
          passwordHash: users.passwordHash,
        })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      return row ?? null;
    },

    async findPublicById(id: string): Promise<SafeUserRecord | null> {
      const [row] = await database
        .select(publicUserColumns)
        .from(users)
        .where(eq(users.id, id))
        .limit(1);

      return row ?? null;
    },

    async createStudent(
      input: CreateStudentRecordInput,
    ): Promise<SafeUserRecord> {
      const [created] = await database
        .insert(users)
        .values({
          name: input.name,
          email: input.email,
          passwordHash: input.passwordHash,
          role: 'STUDENT',
          campus: input.campus,
        })
        .returning(publicUserColumns);

      if (!created) {
        throw new Error('Failed to insert student user');
      }

      return created;
    },
  };
}
