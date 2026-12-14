import type { CreateAcidenteData } from '../entities/Acidente.js';
import type { CreateAsoData } from '../entities/Aso.js';
import type { CreateColaboradorData } from '../entities/Colaborador.js';
import type { CreateEmpresaData } from '../entities/Empresa.js';
import type { CreateRiscoData } from '../entities/Risco.js';
import { ValidationError } from '../errors/AppError.js';
import { validateCreateAcidente, validateUpdateAcidente } from './acidenteValidator.js';
import { validateCreateAso, validateUpdateAso } from './asoValidator.js';
import { validateLogin, validateRegister, validateSenha } from './authValidator.js';
import { validateCreateColaborador, validateUpdateColaborador } from './colaboradorValidator.js';
import { validateCreateEmpresa, validateUpdateEmpresa } from './empresaValidator.js';
import { validateCreateRisco, validateUpdateRisco } from './riscoValidator.js';

/**
 * Regras de entrada dos cadastros. Cada caso confere a mensagem devolvida ao
 * usuário, porque é ela que a interface mostra no formulário.
 */

// Documentos fictícios com dígito verificador válido.
const CNPJ = '11222333000181';
const CPF = '52998224725';

const recusa = (acao: () => unknown, trecho: string): void => {
  expect(acao).toThrow(ValidationError);
  expect(acao).toThrow(trecho);
};

describe('empresaValidator', () => {
  const EMPRESA: CreateEmpresaData = {
    cnpj: '11.222.333/0001-81',
    razaoSocial: '  Mercado Fictício Ltda ',
    nomeFantasia: ' Mercado Fictício ',
    cnae: ' 4711-3/02 ',
    grauRisco: 2,
  };

  it('normaliza CNPJ e apara os textos na criação', () => {
    expect(validateCreateEmpresa(EMPRESA)).toEqual({
      cnpj: CNPJ,
      razaoSocial: 'Mercado Fictício Ltda',
      nomeFantasia: 'Mercado Fictício',
      cnae: '4711-3/02',
      grauRisco: 2,
    });
  });

  it.each<[string, Partial<CreateEmpresaData>, string]>([
    ['CNPJ curto', { cnpj: '1122233300018' }, '14 dígitos'],
    ['CNPJ com dígito verificador errado', { cnpj: '11222333000182' }, 'dígito verificador'],
    ['razão social em branco', { razaoSocial: ' ' }, 'Razão social é obrigatória'],
    ['nome fantasia em branco', { nomeFantasia: '' }, 'Nome fantasia é obrigatório'],
    ['CNAE em branco', { cnae: ' ' }, 'CNAE é obrigatório'],
    ['CNAE longo', { cnae: '12345678901' }, 'no máximo 10'],
    ['grau de risco zero', { grauRisco: 0 }, 'entre 1 e 4'],
    ['grau de risco fracionário', { grauRisco: 2.5 }, 'entre 1 e 4'],
  ])('recusa %s na criação', (_caso, patch, trecho) => {
    recusa(() => validateCreateEmpresa({ ...EMPRESA, ...patch }), trecho);
  });

  it('na atualização valida só os campos enviados', () => {
    expect(validateUpdateEmpresa({ nomeFantasia: ' Novo Nome ' })).toEqual({
      nomeFantasia: 'Novo Nome',
    });
    expect(
      validateUpdateEmpresa({ cnpj: '11.222.333/0001-81', cnae: ' 4711 ', razaoSocial: ' RS ' }),
    ).toEqual({
      cnpj: CNPJ,
      cnae: '4711',
      razaoSocial: 'RS',
    });
    expect(validateUpdateEmpresa({})).toEqual({});
  });

  it.each<[string, Parameters<typeof validateUpdateEmpresa>[0], string]>([
    ['CNPJ inválido', { cnpj: '00000000000000' }, 'dígito verificador'],
    ['razão social vazia', { razaoSocial: ' ' }, 'Razão social não pode ser vazia'],
    ['nome fantasia vazio', { nomeFantasia: ' ' }, 'Nome fantasia não pode ser vazio'],
    ['CNAE vazio', { cnae: '' }, 'CNAE não pode ser vazio'],
    ['CNAE longo', { cnae: '12345678901' }, 'no máximo 10'],
    ['grau de risco 5', { grauRisco: 5 }, 'entre 1 e 4'],
  ])('recusa %s na atualização', (_caso, patch, trecho) => {
    recusa(() => validateUpdateEmpresa(patch), trecho);
  });
});

describe('colaboradorValidator', () => {
  const COLABORADOR: CreateColaboradorData = {
    empresaId: ' empresa-1 ',
    cpf: '529.982.247-25',
    nome: ' Ana Fictícia ',
    cargo: ' Caixa ',
    dataNascimento: '1990-01-01',
    dataAdmissao: '2025-01-01',
  };

  it('normaliza CPF e apara os textos na criação', () => {
    expect(validateCreateColaborador(COLABORADOR)).toMatchObject({
      empresaId: 'empresa-1',
      cpf: CPF,
      nome: 'Ana Fictícia',
      cargo: 'Caixa',
    });
  });

  it.each<[string, Partial<CreateColaboradorData>, string]>([
    ['empresa ausente', { empresaId: ' ' }, 'empresaId é obrigatório'],
    ['CPF curto', { cpf: '5299822472' }, '11 dígitos'],
    ['CPF com dígito verificador errado', { cpf: '52998224726' }, 'dígito verificador'],
    ['nome em branco', { nome: ' ' }, 'Nome é obrigatório'],
    ['cargo em branco', { cargo: '' }, 'Cargo é obrigatório'],
    ['nascimento inválido', { dataNascimento: '31/12/1990' }, 'dataNascimento inválida'],
    ['admissão inválida', { dataAdmissao: 'x' }, 'dataAdmissao inválida'],
    ['demissão inválida', { dataDemissao: 'x' }, 'dataDemissao inválida'],
  ])('recusa %s na criação', (_caso, patch, trecho) => {
    recusa(() => validateCreateColaborador({ ...COLABORADOR, ...patch }), trecho);
  });

  it('na atualização aceita desfazer a demissão com null', () => {
    expect(validateUpdateColaborador({ dataDemissao: null, cargo: ' Gerente ' })).toEqual({
      dataDemissao: null,
      cargo: 'Gerente',
    });
    expect(
      validateUpdateColaborador({ cpf: '529.982.247-25', nome: ' Ana ', empresaId: ' e ' }),
    ).toEqual({
      cpf: CPF,
      nome: 'Ana',
      empresaId: 'e',
    });
  });

  it.each<[string, Parameters<typeof validateUpdateColaborador>[0], string]>([
    ['empresa vazia', { empresaId: ' ' }, 'empresaId não pode ser vazio'],
    ['CPF inválido', { cpf: '11111111111' }, 'dígito verificador'],
    ['nome vazio', { nome: '' }, 'Nome não pode ser vazio'],
    ['cargo vazio', { cargo: ' ' }, 'Cargo não pode ser vazio'],
    ['nascimento inválido', { dataNascimento: 'x' }, 'dataNascimento'],
    ['admissão inválida', { dataAdmissao: 'x' }, 'dataAdmissao'],
    ['demissão inválida', { dataDemissao: 'x' }, 'dataDemissao'],
  ])('recusa %s na atualização', (_caso, patch, trecho) => {
    recusa(() => validateUpdateColaborador(patch), trecho);
  });
});

describe('asoValidator', () => {
  const ASO: CreateAsoData = {
    colaboradorId: ' colab-1 ',
    tipoExame: 'ADMISSIONAL',
    dataExame: '2026-01-10',
    resultado: 'APTO',
    medico: ' Dra. Fictícia ',
    crm: ' 12345 ',
  };

  it('apara os textos na criação', () => {
    expect(validateCreateAso(ASO)).toMatchObject({
      colaboradorId: 'colab-1',
      medico: 'Dra. Fictícia',
      crm: '12345',
    });
  });

  it.each<[string, Partial<Record<keyof CreateAsoData, unknown>>, string]>([
    ['colaborador ausente', { colaboradorId: '' }, 'colaboradorId é obrigatório'],
    ['tipo de exame desconhecido', { tipoExame: 'ANUAL' }, 'Tipo de exame inválido'],
    ['resultado desconhecido', { resultado: 'OK' }, 'Resultado inválido'],
    ['data inválida', { dataExame: 'hoje' }, 'dataExame inválida'],
    ['data no futuro', { dataExame: '2999-01-01' }, 'futuro'],
    ['médico em branco', { medico: ' ' }, 'médico é obrigatório'],
    ['CRM ausente', { crm: undefined }, 'CRM é obrigatório'],
    ['CRM longo', { crm: '1'.repeat(21) }, 'no máximo 20'],
  ])('recusa %s na criação', (_caso, patch, trecho) => {
    recusa(() => validateCreateAso({ ...ASO, ...patch } as CreateAsoData), trecho);
  });

  it('na atualização valida só os campos enviados', () => {
    expect(
      validateUpdateAso({
        medico: ' Dr. Novo ',
        crm: ' 9 ',
        resultado: 'INAPTO',
        tipoExame: 'PERIODICO',
      }),
    ).toEqual({
      medico: 'Dr. Novo',
      crm: '9',
      resultado: 'INAPTO',
      tipoExame: 'PERIODICO',
    });
  });

  it.each<[string, Record<string, unknown>, string]>([
    ['tipo de exame desconhecido', { tipoExame: 'X' }, 'Tipo de exame inválido'],
    ['resultado desconhecido', { resultado: 'X' }, 'Resultado inválido'],
    ['data no futuro', { dataExame: '2999-01-01' }, 'futuro'],
    ['data inválida', { dataExame: 'x' }, 'dataExame inválida'],
    ['médico vazio', { medico: ' ' }, 'médico não pode ser vazio'],
    ['CRM vazio', { crm: ' ' }, 'CRM é obrigatório'],
  ])('recusa %s na atualização', (_caso, patch, trecho) => {
    recusa(() => validateUpdateAso(patch), trecho);
  });
});

describe('riscoValidator', () => {
  const RISCO: CreateRiscoData = {
    empresaId: 'empresa-1',
    descricao: ' Ruído contínuo ',
    tipo: 'FISICO',
    severidade: 3,
    probabilidade: 2,
  };

  it('apara a descrição na criação', () => {
    expect(validateCreateRisco(RISCO).descricao).toBe('Ruído contínuo');
  });

  it.each<[string, Record<string, unknown>, string]>([
    ['empresa ausente', { empresaId: '' }, 'empresaId é obrigatório'],
    ['descrição ausente', { descricao: undefined }, 'Descrição é obrigatória'],
    ['descrição longa', { descricao: 'a'.repeat(501) }, 'no máximo 500'],
    ['tipo desconhecido', { tipo: 'PSICOSSOCIAL' }, 'Tipo de risco inválido'],
    ['severidade 6', { severidade: 6 }, 'Severidade deve ser um inteiro entre 1 e 5'],
    [
      'probabilidade em texto',
      { probabilidade: '3' },
      'Probabilidade deve ser um inteiro entre 1 e 5',
    ],
  ])('recusa %s na criação', (_caso, patch, trecho) => {
    recusa(() => validateCreateRisco({ ...RISCO, ...patch } as CreateRiscoData), trecho);
  });

  it('na atualização valida só os campos enviados', () => {
    expect(
      validateUpdateRisco({
        descricao: ' Calor ',
        tipo: 'FISICO',
        severidade: 5,
        probabilidade: 1,
      }),
    ).toEqual({
      descricao: 'Calor',
      tipo: 'FISICO',
      severidade: 5,
      probabilidade: 1,
    });
    recusa(() => validateUpdateRisco({ descricao: ' ' }), 'Descrição é obrigatória');
    recusa(() => validateUpdateRisco({ tipo: 'X' as never }), 'Tipo de risco inválido');
    recusa(() => validateUpdateRisco({ severidade: 0 }), 'Severidade');
    recusa(() => validateUpdateRisco({ probabilidade: 9 }), 'Probabilidade');
  });
});

describe('acidenteValidator', () => {
  const ACIDENTE: CreateAcidenteData = {
    colaboradorId: ' colab-1 ',
    dataAcidente: '2026-03-02',
    horaAcidente: '1430',
    horasTrabalhadasAntes: '0600',
    tipoAcidente: 'TIPICO',
    localAcidente: ' Depósito ',
    parteAtingida: 'MAO',
    agenteCausador: 'FERRAMENTA',
    tipoLesao: 'CORTE',
    descricao: ' Corte com estilete. ',
    dataAtendimento: '2026-03-02',
    horaAtendimento: '1500',
    medico: ' Dr. Fictício ',
    crm: ' 4321 ',
    ufCrm: 'pb',
  };

  it('preenche os padrões da CAT inicial sem óbito', () => {
    expect(validateCreateAcidente(ACIDENTE)).toMatchObject({
      colaboradorId: 'colab-1',
      localAcidente: 'Depósito',
      descricao: 'Corte com estilete.',
      ufCrm: 'PB',
      cid: null,
      obito: false,
      dataObito: null,
      tipoCat: 'INICIAL',
      comunicadoPolicia: false,
      houveInternacao: false,
      houveAfastamento: false,
      duracaoTratamentoDias: 0,
    });
  });

  it('com óbito exige a data e assume comunicação de óbito', () => {
    const comObito = validateCreateAcidente({ ...ACIDENTE, obito: true, dataObito: '2026-03-03' });

    expect(comObito).toMatchObject({
      obito: true,
      dataObito: '2026-03-03',
      tipoCat: 'COMUNICACAO_OBITO',
    });
    expect(
      validateCreateAcidente({
        ...ACIDENTE,
        obito: true,
        dataObito: '2026-03-03',
        tipoCat: 'REABERTURA',
      }).tipoCat,
    ).toBe('REABERTURA');
  });

  it.each<[string, Record<string, unknown>, string]>([
    ['colaborador ausente', { colaboradorId: ' ' }, 'colaboradorId é obrigatório'],
    ['data do acidente inválida', { dataAcidente: 'x' }, 'dataAcidente inválida'],
    [
      'atendimento antes do acidente',
      { dataAtendimento: '2026-03-01' },
      'não pode ser anterior ao acidente',
    ],
    ['hora com dois pontos', { horaAcidente: '14:30' }, 'horaAcidente deve estar no formato HHMM'],
    ['hora 2460', { horaAtendimento: '2460' }, 'horaAtendimento'],
    ['tipo de acidente desconhecido', { tipoAcidente: 'OUTRO' }, 'tipoAcidente inválido'],
    ['parte atingida desconhecida', { parteAtingida: 'JOELHO' }, 'parteAtingida inválido'],
    ['agente causador desconhecido', { agenteCausador: 'X' }, 'agenteCausador inválido'],
    ['tipo de lesão desconhecido', { tipoLesao: 'X' }, 'tipoLesao inválido'],
    ['tipo de CAT desconhecido', { tipoCat: 'X' }, 'tipoCat inválido'],
    ['duração negativa', { duracaoTratamentoDias: -1 }, 'inteiro não negativo'],
    ['UF com três letras', { ufCrm: 'PBA' }, 'ufCrm'],
    ['local em branco', { localAcidente: ' ' }, 'localAcidente é obrigatório'],
    ['descrição longa', { descricao: 'a'.repeat(1000) }, 'no máximo 999'],
    ['CID fora do padrão', { cid: '123' }, 'CID inválido'],
    ['óbito sem data', { obito: true }, 'exige a data do óbito'],
    [
      'data de óbito sem óbito',
      { dataObito: '2026-03-03' },
      'só pode ser informada quando obito = true',
    ],
    ['data de óbito inválida', { obito: true, dataObito: 'x' }, 'dataObito inválida'],
  ])('recusa %s na criação', (_caso, patch, trecho) => {
    recusa(() => validateCreateAcidente({ ...ACIDENTE, ...patch } as CreateAcidenteData), trecho);
  });

  it('na atualização normaliza UF e CID e trata o óbito', () => {
    expect(
      validateUpdateAcidente({
        ufCrm: 'pe',
        cid: 's61',
        localAcidente: ' Pátio ',
        medico: ' Dra. ',
        crm: ' 1 ',
        descricao: ' d ',
      }),
    ).toEqual({
      ufCrm: 'PE',
      cid: 'S61',
      localAcidente: 'Pátio',
      medico: 'Dra.',
      crm: '1',
      descricao: 'd',
    });
    expect(validateUpdateAcidente({ cid: '' })).toEqual({ cid: null });
    expect(validateUpdateAcidente({ obito: false })).toEqual({ obito: false, dataObito: null });
    expect(validateUpdateAcidente({ dataObito: '2026-03-04' })).toEqual({
      dataObito: '2026-03-04',
    });
  });

  it.each<[string, Record<string, unknown>, string]>([
    ['data do acidente inválida', { dataAcidente: 'x' }, 'dataAcidente'],
    ['data do atendimento inválida', { dataAtendimento: 'x' }, 'dataAtendimento'],
    ['hora do acidente inválida', { horaAcidente: '9' }, 'horaAcidente'],
    ['horas trabalhadas inválidas', { horasTrabalhadasAntes: 'abcd' }, 'horasTrabalhadasAntes'],
    ['hora do atendimento inválida', { horaAtendimento: '99' }, 'horaAtendimento'],
    ['tipo de acidente', { tipoAcidente: 'X' }, 'tipoAcidente'],
    ['tipo de CAT', { tipoCat: 'X' }, 'tipoCat'],
    ['parte atingida', { parteAtingida: 'X' }, 'parteAtingida'],
    ['agente causador', { agenteCausador: 'X' }, 'agenteCausador'],
    ['tipo de lesão', { tipoLesao: 'X' }, 'tipoLesao'],
    ['UF', { ufCrm: 'P' }, 'ufCrm'],
    ['duração fracionária', { duracaoTratamentoDias: 1.5 }, 'inteiro não negativo'],
    ['óbito sem data', { obito: true }, 'exige a data do óbito'],
    ['data de óbito inválida sem o campo óbito', { dataObito: 'x' }, 'dataObito'],
  ])('recusa %s na atualização', (_caso, patch, trecho) => {
    recusa(() => validateUpdateAcidente(patch), trecho);
  });
});

describe('authValidator', () => {
  const REGISTRO = {
    empresaId: ' e1 ',
    nome: ' Ana ',
    email: ' Ana@Exemplo.Test ',
    senha: 'Teste@2026',
  };

  it('normaliza o e-mail e assume OPERADOR quando o papel não vem', () => {
    expect(validateRegister(REGISTRO)).toEqual({
      empresaId: 'e1',
      nome: 'Ana',
      email: 'ana@exemplo.test',
      senha: 'Teste@2026',
      papel: 'OPERADOR',
    });
    expect(validateRegister({ ...REGISTRO, papel: 'ADMIN' }).papel).toBe('ADMIN');
  });

  it.each<[string, Record<string, unknown>, string]>([
    ['empresa ausente', { empresaId: '' }, 'empresaId é obrigatório'],
    ['nome em branco', { nome: ' ' }, 'Nome é obrigatório'],
    ['e-mail sem domínio', { email: 'ana@' }, 'E-mail inválido'],
    ['papel desconhecido', { papel: 'GERENTE' }, 'Papel inválido'],
  ])('recusa registro com %s', (_caso, patch, trecho) => {
    recusa(() => validateRegister({ ...REGISTRO, ...patch } as never), trecho);
  });

  it.each([
    ['ausente', undefined],
    ['com sete caracteres', 'Ab@1234'],
    ['sem maiúscula', 'teste@2026'],
    ['sem caractere especial', 'Teste20266'],
  ])('recusa senha %s', (_caso, senha) => {
    recusa(() => validateSenha(senha), '8 caracteres');
  });

  it('no login não aplica a regra de composição da senha', () => {
    // Senhas criadas antes da regra atual precisam continuar entrando.
    expect(validateLogin({ email: ' ANA@exemplo.test ', senha: 'curta' })).toEqual({
      email: 'ana@exemplo.test',
      senha: 'curta',
    });
    recusa(() => validateLogin({ email: 'sem-arroba', senha: 'x' }), 'E-mail inválido');
    recusa(() => validateLogin({ email: 'ana@exemplo.test', senha: '' }), 'Senha é obrigatória');
  });
});
