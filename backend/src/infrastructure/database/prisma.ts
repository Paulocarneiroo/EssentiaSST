import { PrismaClient } from '@prisma/client';
import { env } from '../../config/env.js';

/**
 * Cliente Prisma único (singleton) compartilhado por toda a aplicação.
 * Em development com `tsx watch`, reutiliza a instância via globalThis para
 * evitar múltiplos clients / prepared statements órfãos no hot-reload.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.nodeEnv !== 'production') {
  globalForPrisma.prisma = prisma;
}

/** Verifica a conectividade com o banco (usado no health check). */
export const ping = async (): Promise<boolean> => {
  const rows = await prisma.$queryRaw<Array<{ ok: number }>>`SELECT 1 AS ok`;
  return rows[0]?.ok === 1;
};
