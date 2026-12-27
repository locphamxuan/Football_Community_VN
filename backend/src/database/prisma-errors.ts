import { Prisma } from '../generated/prisma/client.js';

const matches = (error: unknown, code: string) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

export const isUniqueViolation = (error: unknown): boolean => matches(error, 'P2002');
export const isForeignKeyViolation = (error: unknown): boolean => matches(error, 'P2003');
