import { onlyDigits } from './format';

/** Sequências de um único dígito repetido satisfazem o módulo 11, mas não existem. */
const REPETIDOS = /^(\d)\1+$/;

/** Pesos do segundo dígito; o primeiro usa os 12 últimos desta mesma sequência. */
const PESOS_CNPJ = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/** Valida os dígitos verificadores do CPF (módulo 11), no mesmo critério do backend. */
export const isCpfValido = (cpf: string): boolean => {
  const digits = onlyDigits(cpf);
  if (digits.length !== 11 || REPETIDOS.test(digits)) {
    return false;
  }

  for (const posicao of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < posicao; i += 1) {
      soma += Number(digits[i]) * (posicao + 1 - i);
    }
    const digito = ((soma * 10) % 11) % 10;
    if (digito !== Number(digits[posicao])) {
      return false;
    }
  }

  return true;
};

export const mensagemCpfInvalido = (cpf: string): string => {
  const digits = onlyDigits(cpf);
  if (digits.length === 0) return '';
  if (digits.length !== 11) return 'CPF deve conter exatamente 11 dígitos.';
  if (!isCpfValido(digits)) return 'CPF inválido: o dígito verificador não confere.';
  return '';
};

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

/** Mensagem para datas incompletas ou inexistentes em `<input type="date">`. */
export const mensagemDataInvalida = (input: HTMLInputElement): string => {
  if (input.validity.valueMissing) return 'Informe uma data válida.';
  if (input.validity.badInput) return 'Informe uma data válida.';
  if (input.validity.rangeOverflow || input.validity.rangeUnderflow) {
    return 'Informe uma data válida.';
  }

  const valor = input.value.trim();
  if (!valor) return '';

  const [anoTexto, mesTexto, diaTexto] = valor.split('-');
  const ano = Number(anoTexto);
  const mes = Number(mesTexto);
  const dia = Number(diaTexto);
  if (!ano || !mes || !dia) return 'Informe uma data válida.';

  const data = new Date(ano, mes - 1, dia);
  if (
    data.getFullYear() !== ano ||
    data.getMonth() !== mes - 1 ||
    data.getDate() !== dia
  ) {
    return 'Informe uma data válida.';
  }

  return '';
};
