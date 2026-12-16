import { ValidationError } from '../errors/AppError.js';
import type { LoginData, Papel, RegisterData, UpdateUsuarioData } from '../entities/Usuario.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SENHA_MIN_LENGTH = 8;
const SENHA_MAIUSCULA_REGEX = /[A-Z]/;
const SENHA_ESPECIAL_REGEX = /[^A-Za-z0-9]/
const SENHA_REQUISITOS =
  'A senha deve ter no mínimo 8 caracteres, 1 letra maiúscula e 1 caractere especial.';
const PAPEIS: readonly Papel[] = ['ADMIN', 'OPERADOR'];

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export const validateSenha = (senha: string | undefined): string => {
  if (
    !senha ||
    senha.length < SENHA_MIN_LENGTH ||
    !SENHA_MAIUSCULA_REGEX.test(senha) ||
    !SENHA_ESPECIAL_REGEX.test(senha)
  ) {
    throw new ValidationError(SENHA_REQUISITOS);
  }
  return senha;
};

export const validateRegister = (data: RegisterData): Required<Omit<RegisterData, 'papel'>> & {
  papel: Papel;
} => {
  if (!data.empresaId?.trim()) {
    throw new ValidationError('empresaId é obrigatório.');
  }
  if (!data.nome?.trim()) {
    throw new ValidationError('Nome é obrigatório.');
  }
  if (!data.email?.trim() || !EMAIL_REGEX.test(data.email.trim())) {
    throw new ValidationError('E-mail inválido.');
  }
  const senha = validateSenha(data.senha);
  if (data.papel !== undefined && !PAPEIS.includes(data.papel)) {
    throw new ValidationError(`Papel inválido. Use um de: ${PAPEIS.join(', ')}.`);
  }

  return {
    empresaId: data.empresaId.trim(),
    nome: data.nome.trim(),
    email: normalizeEmail(data.email),
    senha,
    papel: data.papel ?? 'OPERADOR',
  };
};

export const validateLogin = (data: LoginData): LoginData => {
  if (!data.email?.trim() || !EMAIL_REGEX.test(data.email.trim())) {
    throw new ValidationError('E-mail inválido.');
  }
  if (!data.senha) {
    throw new ValidationError('Senha é obrigatória.');
  }
  return { email: normalizeEmail(data.email), senha: data.senha };
};

export const validateUpdateUsuario = (
  data: UpdateUsuarioData,
): Omit<UpdateUsuarioData, 'senha'> & { senha?: string } => {
  const atualizado: Omit<UpdateUsuarioData, 'senha'> & { senha?: string } = {};

  if (data.nome !== undefined) {
    if (!data.nome.trim()) {
      throw new ValidationError('Nome é obrigatório.');
    }
    atualizado.nome = data.nome.trim();
  }

  if (data.email !== undefined) {
    if (!data.email.trim() || !EMAIL_REGEX.test(data.email.trim())) {
      throw new ValidationError('E-mail inválido.');
    }
    atualizado.email = normalizeEmail(data.email);
  }

  if (data.senha !== undefined && data.senha !== '') {
    atualizado.senha = validateSenha(data.senha);
  }

  if (data.papel !== undefined) {
    if (!PAPEIS.includes(data.papel)) {
      throw new ValidationError(`Papel inválido. Use um de: ${PAPEIS.join(', ')}.`);
    }
    atualizado.papel = data.papel;
  }

  return atualizado;
};
