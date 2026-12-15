/**
 * Erro de API/negócio associado a um campo do formulário.
 * O modal exibe a mensagem em vermelho abaixo do input (como as validações nativas),
 * em vez do alerta genérico no topo.
 */
export class FormFieldError extends Error {
  readonly field: string;

  constructor(field: string, message: string) {
    super(message);
    this.name = 'FormFieldError';
    this.field = field;
  }
}

/**
 * Regras conhecidas de erros de API/negócio → name do campo no formulário.
 * Erros sem regra (ou cujo campo não existe no form) ficam no alerta geral do modal.
 */
const REGRAS_CAMPO: ReadonlyArray<{ campo: string; test: RegExp }> = [
  { campo: 'cpf', test: /colaborador com o CPF/i },
  { campo: 'cnpj', test: /empresa com o CNPJ/i },
  { campo: 'email', test: /usuário com o e-mail/i },
  {
    campo: 'dataExame',
    test: /exame admissional pode ser anterior|dataExame/i,
  },
  { campo: 'tipoExame', test: /Tipo de exame inválido/i },
  { campo: 'resultado', test: /Resultado inválido/i },
  { campo: 'crm', test: /CRM é obrigatório|CRM deve ter|^CRM /i },
  { campo: 'medico', test: /Nome do médico/i },
  { campo: 'colaboradorId', test: /colaboradorId/i },
  {
    campo: 'dataAcidente',
    test: /acidente não pode ser anterior à admissão/i,
  },
  {
    campo: 'horaAcidente',
    test: /acidente não pode ser em horário futuro/i,
  },
  {
    campo: 'dataAtendimento',
    test: /atendimento não pode ser anterior ao acidente/i,
  },
  {
    campo: 'horaAtendimento',
    test: /atendimento não pode ser em horário futuro/i,
  },
  {
    campo: 'dataObito',
    test: /data do óbito não pode ser anterior/i,
  },
];

/** Disparado no form quando um erro de API/negócio deve ir para um campo (wizards). */
export const EVENTO_ERRO_CAMPO = 'essentia:erro-campo';

export interface DetalheErroCampo {
  campo: string;
  mensagem: string;
}

/** Resolve o name do campo associado a um erro, ou null se for erro geral. */
export const resolverCampoDoErro = (error: unknown): string | null => {
  if (error instanceof FormFieldError) {
    return error.field;
  }
  if (!(error instanceof Error) || !error.message) {
    return null;
  }
  for (const regra of REGRAS_CAMPO) {
    if (regra.test.test(error.message)) {
      return regra.campo;
    }
  }
  return null;
};

type CampoForm = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const isCampoForm = (el: Element | RadioNodeList | null): el is CampoForm =>
  el instanceof HTMLInputElement ||
  el instanceof HTMLSelectElement ||
  el instanceof HTMLTextAreaElement;

/**
 * Exibe a mensagem em vermelho abaixo do campo (via `invalid` → onInvalid do design system).
 * Retorna false quando o campo não existe — aí o modal deve usar o alerta geral.
 */
export const aplicarErroNoCampo = (
  form: HTMLFormElement,
  campo: string,
  mensagem: string,
): boolean => {
  const el = form.elements.namedItem(campo);
  if (!isCampoForm(el)) {
    return false;
  }

  // Avisa wizards (ex.: acidente em etapas) para ir à etapa do campo e setar o erro no state.
  form.dispatchEvent(
    new CustomEvent<DetalheErroCampo>(EVENTO_ERRO_CAMPO, {
      detail: { campo, mensagem },
      bubbles: true,
    }),
  );

  el.setCustomValidity(mensagem);
  // Dispara `invalid`; handlers do design system atualizam o texto vermelho abaixo do input.
  form.checkValidity();
  // Libera o próximo submit: a mensagem já ficou no state React do campo.
  // Sem isso, mudar outro campo (ex.: tipo de exame) não conseguiria reenviar.
  el.setCustomValidity('');
  el.focus();
  return true;
};
