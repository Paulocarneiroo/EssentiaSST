import { randomInt, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import express from 'express';

/**
 * Apoio dos testes de integração HTTP.
 *
 * Os testes sobem a API real (rotas, controllers, serviços e repositórios Prisma)
 * em uma porta livre e conversam com ela por `fetch`. Precisam de um banco
 * PostgreSQL com as migrations aplicadas, apontado por `DATABASE_URL`.
 * Sem banco, a suíte é pulada com um aviso (ver `carregarApi`).
 */

export interface Api {
  url: string;
  fechar: () => Promise<void>;
  /** Remove as empresas criadas pelos testes (o restante sai em cascata). */
  limparEmpresas: (ids: string[]) => Promise<void>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON das respostas, conferido campo a campo nos testes
export interface Resposta<T = any> {
  status: number;
  corpo: T;
  texto: string;
  tipo: string;
}

/** Sobe a API ou devolve `null` quando não há banco disponível. */
export const carregarApi = async (): Promise<Api | null> => {
  // O simulador do eSocial precisa aceitar tudo para o fluxo feliz ser determinístico.
  process.env.ESOCIAL_CLIENTE = 'sandbox';
  process.env.ESOCIAL_TAXA_REJEICAO = '0';
  process.env.ESOCIAL_AMBIENTE = 'PRODUCAO_RESTRITA';

  try {
    const { prisma, ping } = await import('../infrastructure/database/prisma.js');
    if (!(await ping())) {
      return null;
    }

    const { default: rotas } = await import('../routes/index.js');
    const { errorHandler, notFoundHandler } = await import('../middlewares/errorHandler.js');

    const app = express();
    app.use(express.json());
    app.use('/api', rotas);
    app.use(notFoundHandler);
    app.use(errorHandler);

    const servidor: Server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = servidor.address() as AddressInfo;

    return {
      url: `http://127.0.0.1:${port}/api`,
      fechar: async () => {
        await new Promise<void>((resolve) => servidor.close(() => resolve()));
        await prisma.$disconnect();
      },
      limparEmpresas: async (ids) => {
        await prisma.empresa.deleteMany({ where: { id: { in: ids } } });
      },
    };
  } catch (erro) {
    console.warn(
      `[integração] Banco indisponível, suíte pulada: ${erro instanceof Error ? erro.message.split('\n')[0] : String(erro)}`,
    );
    return null;
  }
};

export const criarCliente =
  (baseUrl: string) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpo JSON das respostas, conferido campo a campo nos testes
  async <T = any>(
    metodo: string,
    caminho: string,
    opcoes: { token?: string; corpo?: unknown } = {},
  ): Promise<Resposta<T>> => {
    const resposta = await fetch(`${baseUrl}${caminho}`, {
      method: metodo,
      headers: {
        ...(opcoes.corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(opcoes.token ? { Authorization: `Bearer ${opcoes.token}` } : {}),
      },
      body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
    });
    const texto = await resposta.text();
    const tipo = resposta.headers.get('content-type') ?? '';
    let corpo: unknown = null;
    if (tipo.includes('application/json') && texto) {
      corpo = JSON.parse(texto);
    }
    return { status: resposta.status, corpo: corpo as T, texto, tipo };
  };

// ─── Documentos fictícios com dígito verificador válido ────────────────────

const digitos = (quantidade: number): number[] =>
  Array.from({ length: quantidade }, () => randomInt(0, 10));

const dvModulo11 = (base: number[], pesos: number[]): number => {
  const soma = base.reduce((total, digito, i) => total + digito * (pesos[i] ?? 0), 0);
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
};

/** CNPJ aleatório e válido (14 dígitos, sem máscara). */
export const cnpjFicticio = (): string => {
  const base = [...digitos(8), 0, 0, 0, 1];
  const d1 = dvModulo11(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = dvModulo11([...base, d1], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return [...base, d1, d2].join('');
};

/** CPF aleatório e válido (11 dígitos, sem máscara). */
export const cpfFicticio = (): string => {
  let base = digitos(9);
  // Sequências de dígitos iguais passam no cálculo, mas são rejeitadas pela regra.
  while (base.every((d) => d === base[0])) {
    base = digitos(9);
  }
  const d1 = dvModulo11(base, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = dvModulo11([...base, d1], [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return [...base, d1, d2].join('');
};

export const comMascaraCnpj = (cnpj: string): string =>
  cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');

export const emailFicticio = (prefixo: string): string =>
  `${prefixo}.${randomUUID().slice(0, 8)}@exemplo.test`;

export const SENHA_VALIDA = 'Teste@2026';

export const isoDiasAtras = (dias: number): string =>
  new Date(Date.now() - dias * 86_400_000).toISOString().slice(0, 10);
