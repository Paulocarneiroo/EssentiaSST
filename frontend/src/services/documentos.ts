import { onlyDigits } from './format';

/** Sequências de um único dígito repetido satisfazem o módulo 11, mas não existem. */
const REPETIDOS = /^(\d)\1+$/;

/** Pesos do segundo dígito; o primeiro usa os 12 últimos desta mesma sequência. */
const PESOS_CNPJ = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/** Valida os dígitos verificadores do CNPJ (módulo 11), no mesmo critério do backend. */
export const isCnpjValido = (cnpj: string): boolean => {
  const digits = onlyDigits(cnpj);
  if (digits.length !== 14 || REPETIDOS.test(digits)) {
    return false;
  }

  for (const posicao of [12, 13]) {
    const pesos = PESOS_CNPJ.slice(PESOS_CNPJ.length - posicao);
    let soma = 0;
    for (let i = 0; i < posicao; i += 1) {
      soma += Number(digits[i]) * (pesos[i] as number);
    }
    const resto = soma % 11;
    const digito = resto < 2 ? 0 : 11 - resto;
    if (digito !== Number(digits[posicao])) {
      return false;
    }
  }

  return true;
};

export const mensagemCnpjInvalido = (cnpj: string): string => {
  const digits = onlyDigits(cnpj);
  if (digits.length === 0) return '';
  if (digits.length !== 14) return 'CNPJ deve conter exatamente 14 dígitos.';
  if (!isCnpjValido(digits)) return 'CNPJ inválido: o dígito verificador não confere.';
  return '';
};
