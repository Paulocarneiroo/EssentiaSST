import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type FormEvent,
  type InvalidEvent,
} from 'react';
import { Link } from 'react-router-dom';
import iconPencil from '../../assets/icons/menu-pencil.svg';
import iconSearch from '../../assets/icons/search-magnifier.svg';
import iconTrash from '../../assets/icons/menu-trash.svg';
import { acidenteService, type AcidenteFormData } from '../../services/acidenteService';
import { colaboradorService } from '../../services/colaboradorService';
import { mensagemDataInvalida } from '../../services/documentos';
import { eventoService } from '../../services/eventoService';
import {
  formatDate,
  formatHora,
  hojeInput,
  maskCrm,
  mensagemCrmInvalido,
  onlyDigits,
  parseCrmMascarado,
  toDateInput,
  toHoraInput,
} from '../../services/format';
import {
  LABEL_AGENTE_CAUSADOR,
  LABEL_PARTE_ATINGIDA,
  LABEL_STATUS_EVENTO,
  LABEL_TIPO_ACIDENTE,
  LABEL_TIPO_CAT,
  LABEL_TIPO_LESAO,
  VARIANT_STATUS_EVENTO,
  opcoesDe,
} from '../../services/labels';
import { isAdmin } from '../../state/session';
import {
  AGENTES_CAUSADORES,
  PARTES_ATINGIDAS,
  TIPOS_ACIDENTE,
  TIPOS_CAT,
  TIPOS_LESAO,
  type Acidente,
  type TipoAcidente,
} from '../../types/acidente';
import type { Colaborador } from '../../types/colaborador';
import type { EventoESocial } from '../../types/evento';
import {
  Badge,
  FiltroSelect,
  Loading,
  MenuAcoes,
  PageError,
  PageHeader,
  Paginacao,
  Table,
  useDocumentTitle,
} from '../components';
import {
  CheckField,
  readBoolean,
  readNumber,
  readString,
  SelectField,
  TextareaField,
  TextField,
} from '../formFields';
import {
  EVENTO_ERRO_CAMPO,
  type DetalheErroCampo,
} from '../formFieldErrors';
import { openConfirm, openFormModal, type FormModalCamposProps } from '../modal';
import { showToast } from '../toast';

const ITENS_POR_PAGINA = 5;

const ETAPAS = [
  { id: 0, titulo: 'Ocorrência' },
  { id: 1, titulo: 'Lesão' },
  { id: 2, titulo: 'Atendimento médico' },
] as const;

type EtapaId = (typeof ETAPAS)[number]['id'];

const MSG_ACIDENTE_ANTES_ADMISSAO =
  'O acidente não pode ser anterior à admissão do colaborador.';
const MSG_ACIDENTE_FUTURO = 'O acidente não pode ser em horário futuro.';
const MSG_ATENDIMENTO_ANTES_ACIDENTE =
  'O atendimento não pode ser anterior ao acidente.';
const MSG_ATENDIMENTO_FUTURO = 'O atendimento não pode ser em horário futuro.';
const MSG_OBITO_ANTES_ACIDENTE =
  'A data do óbito não pode ser anterior à data do acidente.';

/** Combina `YYYY-MM-DD` + hora (`HH:MM` ou `HHMM`) em Date local. */
const momentoLocal = (dataIso: string, hora: string): Date | null => {
  const digitos = onlyDigits(hora).padStart(4, '0').slice(0, 4);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataIso) || digitos.length !== 4) return null;
  const [ano, mes, dia] = dataIso.split('-').map(Number);
  const horas = Number(digitos.slice(0, 2));
  const minutos = Number(digitos.slice(2, 4));
  if (
    Number.isNaN(ano) ||
    Number.isNaN(mes) ||
    Number.isNaN(dia) ||
    Number.isNaN(horas) ||
    Number.isNaN(minutos)
  ) {
    return null;
  }
  return new Date(ano!, mes! - 1, dia!, horas, minutos, 0, 0);
};

const isCampoForm = (
  el: Element,
): el is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement =>
  el instanceof HTMLInputElement ||
  el instanceof HTMLSelectElement ||
  el instanceof HTMLTextAreaElement;

const focarCampo = (form: HTMLFormElement, campo: string): void => {
  const el = form.elements.namedItem(campo);
  if (el instanceof HTMLElement) el.focus();
};

const validarPainel = (painel: HTMLElement): boolean => {
  const campos = painel.querySelectorAll('input, select, textarea');
  for (const el of campos) {
    if (!isCampoForm(el)) continue;
    if (el instanceof HTMLInputElement && el.type === 'hidden') continue;
    if (!el.checkValidity()) {
      el.dispatchEvent(new Event('invalid', { cancelable: true }));
      el.focus();
      return false;
    }
  }
  return true;
};

type FiltroNatureza = 'todos' | TipoAcidente;

const OPCOES_FILTRO = [
  { valor: 'todos' as const, label: 'Todos' },
  ...TIPOS_ACIDENTE.map((tipo) => ({
    valor: tipo,
    label: LABEL_TIPO_ACIDENTE[tipo],
  })),
];

const aplicarValidacaoData = (input: HTMLInputElement): string => {
  input.setCustomValidity('');
  const mensagem = mensagemDataInvalida(input);
  input.setCustomValidity(mensagem);
  return mensagem;
};

/** Conta UF + número digitados (ignora o prefixo fixo `CRM-`). */
const conteudoCrmAntesDoCaret = (valor: string, caret: number): number => {
  const antes = valor.slice(0, caret);
  const semPrefixo = antes.replace(/^CRM[-\s]*/i, '');
  return semPrefixo.replace(/[^A-Za-z0-9]/g, '').length;
};

const posicaoCaretCrm = (mascarado: string, conteudoAntes: number): number => {
  if (!mascarado) return 0;
  const inicioConteudo = mascarado.startsWith('CRM-') ? 4 : 0;
  if (conteudoAntes <= 0) return inicioConteudo;

  let vistos = 0;
  for (let i = inicioConteudo; i < mascarado.length; i += 1) {
    if (/[A-Z0-9]/i.test(mascarado[i] ?? '')) {
      vistos += 1;
      if (vistos === conteudoAntes) return i + 1;
    }
  }
  return mascarado.length;
};

const aplicarMascaraCrm = (input: HTMLInputElement): string => {
  const anterior = input.value;
  const caret = input.selectionStart ?? anterior.length;
  const conteudoAntes = conteudoCrmAntesDoCaret(anterior, caret);
  input.value = maskCrm(anterior);
  const proxima = posicaoCaretCrm(input.value, conteudoAntes);
  input.setSelectionRange(proxima, proxima);
  const mensagem = mensagemCrmInvalido(input.value);
  input.setCustomValidity(mensagem);
  return mensagem;
};

const valorCrmInicial = (acidente?: Acidente): string => {
  if (!acidente) return '';
  const mascarado = maskCrm(acidente.crm);
  if (/^CRM-[A-Z]{2} /.test(mascarado)) return mascarado;
  if (acidente.ufCrm) return maskCrm(`${acidente.ufCrm}${onlyDigits(acidente.crm)}`);
  return mascarado;
};

const FormularioAcidente = ({
  colaboradores,
  acidente,
  colaboradorFixo,
  erroModal = null,
  busy = false,
  confirmLabel = 'Registrar',
  cancelLabel = 'Cancelar',
}: {
  colaboradores: Colaborador[];
  acidente?: Acidente;
  colaboradorFixo?: string;
} & FormModalCamposProps) => {
  const [etapa, setEtapa] = useState<EtapaId>(0);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [houveObito, setHouveObito] = useState(Boolean(acidente?.obito));
  const corpoRef = useRef<HTMLDivElement>(null);
  const camposRef = useRef<HTMLDivElement>(null);

  const definirErro = (campo: string, mensagem: string): void => {
    setErros((atual) => ({ ...atual, [campo]: mensagem }));
  };

  const onInvalidSelect =
    (campo: string) =>
    (event: InvalidEvent<HTMLSelectElement>): void => {
      event.preventDefault();
      definirErro(campo, event.currentTarget.validationMessage || 'Selecione uma opção.');
    };

  const onChangeSelect =
    (campo: string) =>
    (event: ChangeEvent<HTMLSelectElement>): void => {
      event.currentTarget.setCustomValidity('');
      if (event.currentTarget.value) definirErro(campo, '');
      // Trocar o trabalhador exige revalidar a data do acidente × admissão.
      if (campo === 'colaboradorId') definirErro('dataAcidente', '');
    };

  const onInputTexto =
    (campo: string) =>
    (event: FormEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
      event.currentTarget.setCustomValidity('');
      if (event.currentTarget.value.trim()) definirErro(campo, '');
    };

  const onInvalidTexto =
    (campo: string, fallback: string) =>
    (event: InvalidEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
      event.preventDefault();
      definirErro(campo, event.currentTarget.validationMessage || fallback);
    };

  const onInputData =
    (campo: string) =>
    (event: FormEvent<HTMLInputElement>): void => {
      definirErro(campo, aplicarValidacaoData(event.currentTarget));
    };

  const onBlurData =
    (campo: string) =>
    (event: FocusEvent<HTMLInputElement>): void => {
      definirErro(campo, aplicarValidacaoData(event.currentTarget));
    };

  const onInvalidData =
    (campo: string) =>
    (event: InvalidEvent<HTMLInputElement>): void => {
      event.preventDefault();
      definirErro(campo, event.currentTarget.validationMessage || 'Informe uma data válida.');
    };

  const onInputCrm = (event: FormEvent<HTMLInputElement>): void => {
    const mensagem = aplicarMascaraCrm(event.currentTarget);
    const completo = Boolean(parseCrmMascarado(event.currentTarget.value));
    setErros((atual) => ({ ...atual, crm: completo ? mensagem : '' }));
  };

  const onBlurCrm = (event: FocusEvent<HTMLInputElement>): void => {
    definirErro('crm', aplicarMascaraCrm(event.currentTarget));
  };

  const onInvalidCrm = (event: InvalidEvent<HTMLInputElement>): void => {
    event.preventDefault();
    definirErro(
      'crm',
      event.currentTarget.validationMessage || mensagemCrmInvalido(event.currentTarget.value),
    );
  };

  useEffect(() => {
    corpoRef.current?.scrollTo({ top: 0 });
  }, [etapa]);

  // Erro de API em campo de outra etapa → volta para a etapa e mostra abaixo do input.
  useEffect(() => {
    const form = camposRef.current?.closest('form');
    if (!form) return;

    const handler = (event: Event): void => {
      const { campo, mensagem } = (event as CustomEvent<DetalheErroCampo>).detail;
      const el = form.elements.namedItem(campo);
      if (!isCampoForm(el)) return;
      const painel = el.closest<HTMLElement>('[data-etapa]');
      if (painel?.dataset.etapa !== undefined) {
        setEtapa(Number(painel.dataset.etapa) as EtapaId);
      }
      definirErro(campo, mensagem);
      requestAnimationFrame(() => el.focus());
    };

    form.addEventListener(EVENTO_ERRO_CAMPO, handler);
    return () => form.removeEventListener(EVENTO_ERRO_CAMPO, handler);
  }, []);

  const validarRegrasEtapa = (etapaAtual: EtapaId, form: HTMLFormElement): boolean => {
    if (etapaAtual === 0) {
      const colaboradorId = colaboradorFixo ?? readString(form, 'colaboradorId');
      const colaborador = colaboradores.find((item) => item.id === colaboradorId);
      const dataAcidente = readString(form, 'dataAcidente');
      const horaAcidente = readString(form, 'horaAcidente');
      if (colaborador && dataAcidente) {
        const admissao = toDateInput(colaborador.dataAdmissao);
        if (admissao && dataAcidente < admissao) {
          definirErro('dataAcidente', MSG_ACIDENTE_ANTES_ADMISSAO);
          focarCampo(form, 'dataAcidente');
          return false;
        }
      }

      const momentoAcidente = momentoLocal(dataAcidente, horaAcidente);
      if (momentoAcidente && momentoAcidente.getTime() > Date.now()) {
        definirErro('horaAcidente', MSG_ACIDENTE_FUTURO);
        focarCampo(form, 'horaAcidente');
        return false;
      }

      if (readBoolean(form, 'obito')) {
        const dataObito = readString(form, 'dataObito');
        if (dataAcidente && dataObito && dataObito < dataAcidente) {
          definirErro('dataObito', MSG_OBITO_ANTES_ACIDENTE);
          focarCampo(form, 'dataObito');
          return false;
        }
      }
    }

    if (etapaAtual === 2) {
      const dataAcidente = readString(form, 'dataAcidente');
      const horaAcidente = readString(form, 'horaAcidente');
      const dataAtendimento = readString(form, 'dataAtendimento');
      const horaAtendimento = readString(form, 'horaAtendimento');

      if (dataAcidente && dataAtendimento && dataAtendimento < dataAcidente) {
        definirErro('dataAtendimento', MSG_ATENDIMENTO_ANTES_ACIDENTE);
        focarCampo(form, 'dataAtendimento');
        return false;
      }

      const momentoAcidente = momentoLocal(dataAcidente, horaAcidente);
      const momentoAtendimento = momentoLocal(dataAtendimento, horaAtendimento);
      if (
        momentoAtendimento &&
        momentoAcidente &&
        momentoAtendimento.getTime() < momentoAcidente.getTime()
      ) {
        definirErro('horaAtendimento', MSG_ATENDIMENTO_ANTES_ACIDENTE);
        focarCampo(form, 'horaAtendimento');
        return false;
      }

      if (momentoAtendimento && momentoAtendimento.getTime() > Date.now()) {
        definirErro('horaAtendimento', MSG_ATENDIMENTO_FUTURO);
        focarCampo(form, 'horaAtendimento');
        return false;
      }
    }

    return true;
  };

  const continuar = (): void => {
    const form = camposRef.current?.closest('form');
    const painel = camposRef.current?.querySelector<HTMLElement>(`[data-etapa="${etapa}"]`);
    if (!form || !painel || !validarPainel(painel)) return;
    if (!validarRegrasEtapa(etapa, form)) return;
    setErros({});
    setEtapa((atual) => Math.min(atual + 1, ETAPAS.length - 1) as EtapaId);
  };

  const voltar = (): void => {
    setErros({});
    setEtapa((atual) => Math.max(atual - 1, 0) as EtapaId);
  };

  const avancarOuEnviar = (): void => {
    if (etapa < ETAPAS.length - 1) {
      continuar();
      return;
    }
    const form = camposRef.current?.closest('form');
    const painel = camposRef.current?.querySelector<HTMLElement>(`[data-etapa="${etapa}"]`);
    if (!form || !painel || !validarPainel(painel)) return;
    if (!validarRegrasEtapa(etapa, form)) return;
    form.requestSubmit();
  };

  const ultimaEtapa = etapa === ETAPAS.length - 1;

  return (
    <>
      <div ref={corpoRef} className="form-dialog-body">
        {erroModal ? (
          <div className="alert alert-danger" role="alert">
            {erroModal}
          </div>
        ) : null}

        <nav className="form-etapas" aria-label="Etapas do cadastro">
          {ETAPAS.map((item, indice) => {
            const concluida = indice < etapa;
            const atual = indice === etapa;
            return (
              <div
                key={item.id}
                className={`form-etapa${atual ? ' is-atual' : ''}${concluida ? ' is-concluida' : ''}`}
              >
                <span className="form-etapa-indice" aria-hidden="true">
                  {indice + 1}
                </span>
                <span className="form-etapa-titulo">{item.titulo}</span>
              </div>
            );
          })}
        </nav>

        <div ref={camposRef} className="form-dialog-fields">
          <div data-etapa="0" hidden={etapa !== 0}>
            {colaboradorFixo ? (
              <input type="hidden" name="colaboradorId" value={colaboradorFixo} />
            ) : (
              <SelectField
                name="colaboradorId"
                label="Trabalhador acidentado"
                col={12}
                required={etapa === 0}
                options={colaboradores.map((colaborador) => ({
                  value: colaborador.id,
                  label: colaborador.nome,
                }))}
                value={acidente?.colaboradorId}
                disabled={Boolean(acidente)}
                help={acidente ? 'O trabalhador da CAT não pode ser alterado.' : undefined}
                error={erros.colaboradorId}
                onChange={onChangeSelect('colaboradorId')}
                onInvalid={onInvalidSelect('colaboradorId')}
              />
            )}
            <TextField
              name="dataAcidente"
              label="Data do acidente"
              type="date"
              col={12}
              required={etapa === 0}
              max={hojeInput()}
              value={acidente ? toDateInput(acidente.dataAcidente) : hojeInput()}
              error={erros.dataAcidente}
              onInput={onInputData('dataAcidente')}
              onBlur={onBlurData('dataAcidente')}
              onInvalid={onInvalidData('dataAcidente')}
            />
            <TextField
              name="horaAcidente"
              label="Hora do acidente"
              type="time"
              col={12}
              required={etapa === 0}
              value={toHoraInput(acidente?.horaAcidente)}
              error={erros.horaAcidente}
              onInput={onInputTexto('horaAcidente')}
              onInvalid={onInvalidTexto('horaAcidente', 'Informe a hora do acidente.')}
            />
            <TextField
              name="horasTrabalhadasAntes"
              label="Horas trabalhadas antes"
              type="time"
              col={12}
              required={etapa === 0}
              value={toHoraInput(acidente?.horasTrabalhadasAntes ?? '0000')}
              help="Tempo decorrido da jornada até o acidente."
              error={erros.horasTrabalhadasAntes}
              onInput={onInputTexto('horasTrabalhadasAntes')}
              onInvalid={onInvalidTexto('horasTrabalhadasAntes', 'Informe as horas trabalhadas.')}
            />
            <SelectField
              name="tipoAcidente"
              label="Natureza"
              col={12}
              required={etapa === 0}
              options={opcoesDe(TIPOS_ACIDENTE, LABEL_TIPO_ACIDENTE)}
              value={acidente?.tipoAcidente}
              error={erros.tipoAcidente}
              onChange={onChangeSelect('tipoAcidente')}
              onInvalid={onInvalidSelect('tipoAcidente')}
            />
            <SelectField
              name="tipoCat"
              label="Tipo de CAT"
              col={12}
              required={etapa === 0}
              options={opcoesDe(TIPOS_CAT, LABEL_TIPO_CAT)}
              value={acidente?.tipoCat ?? 'INICIAL'}
              error={erros.tipoCat}
              onChange={onChangeSelect('tipoCat')}
              onInvalid={onInvalidSelect('tipoCat')}
            />
            <TextField
              name="localAcidente"
              label="Local do acidente"
              col={12}
              required={etapa === 0}
              maxlength={255}
              value={acidente?.localAcidente}
              error={erros.localAcidente}
              onInput={onInputTexto('localAcidente')}
              onInvalid={onInvalidTexto('localAcidente', 'Informe o local do acidente.')}
            />
            <CheckField
              name="comunicadoPolicia"
              label="Comunicado à autoridade policial"
              col={12}
              checked={acidente?.comunicadoPolicia}
            />
            <CheckField
              name="obito"
              label="Houve óbito"
              col={12}
              checked={acidente?.obito}
              onChange={(event) => {
                setHouveObito(event.currentTarget.checked);
                if (!event.currentTarget.checked) definirErro('dataObito', '');
              }}
            />
            {houveObito ? (
              <TextField
                name="dataObito"
                label="Data do óbito"
                type="date"
                col={12}
                required={etapa === 0}
                max={hojeInput()}
                value={toDateInput(acidente?.dataObito)}
                error={erros.dataObito}
                onInput={onInputData('dataObito')}
                onBlur={onBlurData('dataObito')}
                onInvalid={onInvalidData('dataObito')}
              />
            ) : null}
          </div>

          <div data-etapa="1" hidden={etapa !== 1}>
            <SelectField
              name="parteAtingida"
              label="Parte atingida"
              col={12}
              required={etapa === 1}
              options={opcoesDe(PARTES_ATINGIDAS, LABEL_PARTE_ATINGIDA)}
              value={acidente?.parteAtingida}
              error={erros.parteAtingida}
              onChange={onChangeSelect('parteAtingida')}
              onInvalid={onInvalidSelect('parteAtingida')}
            />
            <SelectField
              name="agenteCausador"
              label="Agente causador"
              col={12}
              required={etapa === 1}
              options={opcoesDe(AGENTES_CAUSADORES, LABEL_AGENTE_CAUSADOR)}
              value={acidente?.agenteCausador}
              error={erros.agenteCausador}
              onChange={onChangeSelect('agenteCausador')}
              onInvalid={onInvalidSelect('agenteCausador')}
            />
            <SelectField
              name="tipoLesao"
              label="Natureza da lesão"
              col={12}
              required={etapa === 1}
              options={opcoesDe(TIPOS_LESAO, LABEL_TIPO_LESAO)}
              value={acidente?.tipoLesao}
              error={erros.tipoLesao}
              onChange={onChangeSelect('tipoLesao')}
              onInvalid={onInvalidSelect('tipoLesao')}
            />
            <TextareaField
              name="descricao"
              label="Descrição do acidente"
              col={12}
              required={etapa === 1}
              rows={3}
              maxlength={999}
              value={acidente?.descricao}
              error={erros.descricao}
              onInput={onInputTexto('descricao')}
              onInvalid={onInvalidTexto('descricao', 'Descreva o acidente.')}
            />
          </div>

          <div data-etapa="2" hidden={etapa !== 2}>
            <TextField
              name="dataAtendimento"
              label="Data do atendimento"
              type="date"
              col={12}
              required={etapa === 2}
              max={hojeInput()}
              value={acidente ? toDateInput(acidente.dataAtendimento) : hojeInput()}
              error={erros.dataAtendimento}
              onInput={onInputData('dataAtendimento')}
              onBlur={onBlurData('dataAtendimento')}
              onInvalid={onInvalidData('dataAtendimento')}
            />
            <TextField
              name="horaAtendimento"
              label="Hora do atendimento"
              type="time"
              col={12}
              required={etapa === 2}
              value={toHoraInput(acidente?.horaAtendimento)}
              error={erros.horaAtendimento}
              onInput={onInputTexto('horaAtendimento')}
              onInvalid={onInvalidTexto('horaAtendimento', 'Informe a hora do atendimento.')}
            />
            <TextField
              name="cid"
              label="CID-10"
              col={12}
              maxlength={6}
              placeholder="S61.0"
              value={acidente?.cid}
            />
            <TextField
              name="medico"
              label="Médico"
              col={12}
              required={etapa === 2}
              value={acidente?.medico}
              error={erros.medico}
              onInput={onInputTexto('medico')}
              onInvalid={onInvalidTexto('medico', 'Informe o nome do médico.')}
            />
            <TextField
              name="crm"
              label="CRM"
              col={12}
              required={etapa === 2}
              maxlength={17}
              autoComplete="off"
              placeholder="CRM-PE 12345"
              value={valorCrmInicial(acidente)}
              error={erros.crm}
              onInput={onInputCrm}
              onBlur={onBlurCrm}
              onInvalid={onInvalidCrm}
              help="Digite a UF (somente siglas válidas) e o número do registro."
            />
            <TextField
              name="duracaoTratamentoDias"
              label="Dias de tratamento"
              type="number"
              col={12}
              min={0}
              value={acidente?.duracaoTratamentoDias ?? 0}
            />
            <CheckField
              name="houveInternacao"
              label="Houve internação"
              col={12}
              checked={acidente?.houveInternacao}
            />
            <CheckField
              name="houveAfastamento"
              label="Houve afastamento"
              col={12}
              checked={acidente?.houveAfastamento}
            />
          </div>
        </div>
      </div>

      <div className="form-dialog-footer">
        <button
          type="button"
          className="form-dialog-btn form-dialog-btn-text"
          data-bs-dismiss="modal"
        >
          {cancelLabel}
        </button>
        {etapa > 0 ? (
          <button
            type="button"
            className="form-dialog-btn form-dialog-btn-text"
            onClick={voltar}
            disabled={busy}
          >
            Voltar
          </button>
        ) : null}
        <button
          type="button"
          className="form-dialog-btn form-dialog-btn-primary"
          onClick={avancarOuEnviar}
          disabled={busy}
        >
          {busy ? (
            <>
              <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
              Salvando...
            </>
          ) : ultimaEtapa ? (
            confirmLabel
          ) : (
            'Continuar'
          )}
        </button>
      </div>
    </>
  );
};

const lerAcidenteForm = (form: HTMLFormElement, colaboradorId?: string): AcidenteFormData => {
  const crmLido = readString(form, 'crm');
  const crmParseado = parseCrmMascarado(crmLido);

  return {
    colaboradorId: colaboradorId ?? readString(form, 'colaboradorId'),
    dataAcidente: readString(form, 'dataAcidente'),
    horaAcidente: readString(form, 'horaAcidente'),
    horasTrabalhadasAntes: readString(form, 'horasTrabalhadasAntes'),
    tipoAcidente: readString(form, 'tipoAcidente') as AcidenteFormData['tipoAcidente'],
    tipoCat: readString(form, 'tipoCat') as AcidenteFormData['tipoCat'],
    obito: readBoolean(form, 'obito'),
    dataObito: readString(form, 'dataObito') || null,
    comunicadoPolicia: readBoolean(form, 'comunicadoPolicia'),
    localAcidente: readString(form, 'localAcidente'),
    parteAtingida: readString(form, 'parteAtingida') as AcidenteFormData['parteAtingida'],
    agenteCausador: readString(form, 'agenteCausador') as AcidenteFormData['agenteCausador'],
    tipoLesao: readString(form, 'tipoLesao') as AcidenteFormData['tipoLesao'],
    descricao: readString(form, 'descricao'),
    cid: readString(form, 'cid') || null,
    dataAtendimento: readString(form, 'dataAtendimento'),
    horaAtendimento: readString(form, 'horaAtendimento'),
    houveInternacao: readBoolean(form, 'houveInternacao'),
    houveAfastamento: readBoolean(form, 'houveAfastamento'),
    duracaoTratamentoDias: readNumber(form, 'duracaoTratamentoDias'),
    medico: readString(form, 'medico'),
    crm: crmParseado?.crm ?? crmLido,
    ufCrm: crmParseado?.ufCrm ?? '',
  };
};

export interface ModalAcidenteOptions {
  colaboradores: Colaborador[];
  acidente?: Acidente;
  colaboradorId?: string;
  aoConcluir: () => Promise<void> | void;
}

export const abrirModalAcidente = ({
  colaboradores,
  acidente,
  colaboradorId,
  aoConcluir,
}: ModalAcidenteOptions): void => {
  openFormModal({
    titulo: acidente ? 'Editar acidente' : 'Registrar acidente',
    subtitulo: acidente
      ? `${LABEL_TIPO_ACIDENTE[acidente.tipoAcidente]} · ${formatDate(acidente.dataAcidente)}`
      : undefined,
    estilo: 'design',
    semRodape: true,
    campos: (
      <FormularioAcidente
        colaboradores={colaboradores}
        acidente={acidente}
        colaboradorFixo={acidente ? undefined : colaboradorId}
      />
    ),
    confirmLabel: acidente ? 'Salvar dados' : 'Registrar',
    onConfirm: async (form) => {
      const dados = lerAcidenteForm(form, acidente?.colaboradorId ?? colaboradorId);
      if (acidente) {
        await acidenteService.atualizar(acidente.id, dados);
        showToast('Acidente atualizado.');
      } else {
        await acidenteService.criar(dados);
        showToast('Acidente registrado. Gere a CAT (S-2210) para comunicar ao eSocial.');
      }
      await aoConcluir();
    },
  });
};

export const CelulaCatDoAcidente = ({
  acidente,
  evento,
  onGerar,
  gerando,
}: {
  acidente: Acidente;
  evento?: EventoESocial;
  onGerar: (id: string) => void;
  gerando: boolean;
}) => {
  if (evento) {
    return (
      <Link to="/esocial" className="text-decoration-none">
        <Badge
          estilo="design"
          label={`S-2210 ${LABEL_STATUS_EVENTO[evento.status]}`}
          variant={VARIANT_STATUS_EVENTO[evento.status]}
        />
      </Link>
    );
  }
  return (
    <button
      type="button"
      className="form-dialog-btn form-dialog-btn-primary form-dialog-btn-sm"
      disabled={gerando}
      onClick={() => onGerar(acidente.id)}
    >
      Gerar CAT
    </button>
  );
};

export const AcidentePage = () => {
  useDocumentTitle('Acidentes');
  const [acidentes, setAcidentes] = useState<Acidente[]>([]);
  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const [eventos, setEventos] = useState<EventoESocial[]>([]);
  const [filtro, setFiltro] = useState<FiltroNatureza>('todos');
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(1);
  const [gerandoId, setGerandoId] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async (): Promise<void> => {
    const [listaAcidentes, listaColaboradores, listaEventos] = await Promise.all([
      acidenteService.listar(),
      colaboradorService.listar(),
      eventoService.listar(),
    ]);
    setAcidentes(listaAcidentes);
    setColaboradores(listaColaboradores);
    setEventos(listaEventos);
  }, []);

  useEffect(() => {
    let ativo = true;
    void recarregar()
      .catch((error: unknown) => {
        if (!ativo) return;
        setErro(error instanceof Error ? error.message : 'Não foi possível carregar esta página.');
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [recarregar]);

  if (erro) return <PageError titulo="Acidentes" mensagem={erro} />;
  if (carregando) return <Loading variant="lista" />;

  const nomePorId = (id: string): string =>
    colaboradores.find((colaborador) => colaborador.id === id)?.nome ?? 'Colaborador removido';

  const eventoDoAcidente = (acidenteId: string): EventoESocial | undefined =>
    eventos.find((evento) => evento.acidenteId === acidenteId);

  const visiveis = acidentes
    .filter((acidente) => (filtro === 'todos' ? true : acidente.tipoAcidente === filtro))
    .filter((acidente) => {
      const termo = busca.trim().toLowerCase();
      if (!termo) return true;
      const nome = nomePorId(acidente.colaboradorId).toLowerCase();
      const local = acidente.localAcidente.toLowerCase();
      const lesao = LABEL_TIPO_LESAO[acidente.tipoLesao].toLowerCase();
      const natureza = LABEL_TIPO_ACIDENTE[acidente.tipoAcidente].toLowerCase();
      return (
        nome.includes(termo) ||
        local.includes(termo) ||
        lesao.includes(termo) ||
        natureza.includes(termo) ||
        acidente.descricao.toLowerCase().includes(termo)
      );
    });

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / ITENS_POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const inicioIndice = (paginaAtual - 1) * ITENS_POR_PAGINA;
  const paginaItens = visiveis.slice(inicioIndice, inicioIndice + ITENS_POR_PAGINA);
  const inicioExibicao = visiveis.length === 0 ? 0 : inicioIndice + 1;
  const fimExibicao = Math.min(inicioIndice + ITENS_POR_PAGINA, visiveis.length);

  const gerarCat = async (acidenteId: string): Promise<void> => {
    setGerandoId(acidenteId);
    try {
      await eventoService.gerarDeAcidente(acidenteId);
      showToast('CAT (S-2210) gerada e validada contra o schema.');
      await recarregar();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Não foi possível gerar a CAT.', 'danger');
    } finally {
      setGerandoId(null);
    }
  };

  const remover = async (acidente: Acidente): Promise<void> => {
    const confirmado = await openConfirm({
      titulo: 'Remover acidente',
      subtitulo: `${nomePorId(acidente.colaboradorId)} · ${formatDate(acidente.dataAcidente)}`,
      mensagem:
        'Excluir o acidente remove o registro que fundamenta a CAT. Essa ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
      cancelLabel: 'Cancelar',
      variant: 'danger',
      estilo: 'design',
    });
    if (!confirmado) return;
    await acidenteService.remover(acidente.id);
    showToast('Acidente removido.');
    await recarregar();
  };

  return (
    <>
      <PageHeader
        titulo="Acidentes"
        subtitulo="CAT devida até o 1º dia útil seguinte ao acidente — e de imediato em caso de óbito (Lei 8.213/91, art. 22)."
        acoes={
          <button
            type="button"
            className="form-dialog-btn form-dialog-btn-primary"
            onClick={() => abrirModalAcidente({ colaboradores, aoConcluir: recarregar })}
          >
            Registrar acidente
          </button>
        }
      />

      <div className="lista-filtros mb-3">
        <div className="lista-filtros-busca">
          <label className="busca-campo">
            <span className="busca-campo-icone" aria-hidden="true">
              <img src={iconSearch} alt="" width={24} height={24} />
            </span>
            <input
              type="search"
              className="busca-campo-input"
              placeholder="Buscar por trabalhador, local ou lesão"
              aria-label="Buscar acidente"
              value={busca}
              onChange={(event) => {
                setBusca(event.target.value);
                setPagina(1);
              }}
            />
          </label>
          <button
            type="button"
            className="lista-filtros-limpar"
            onClick={() => {
              setBusca('');
              setFiltro('todos');
              setPagina(1);
            }}
          >
            Limpar filtros
          </button>
        </div>
        <div className="lista-filtros-controles">
          <FiltroSelect
            valor={filtro}
            opcoes={[...OPCOES_FILTRO]}
            onChange={(valor) => {
              setFiltro(valor);
              setPagina(1);
            }}
            ariaLabel="Filtrar por natureza"
          />
        </div>
      </div>

      <Table
        estilo="design"
        colunas={['Ocorrência', 'Trabalhador', 'Natureza', 'Lesão', 'Comunicação', 'eSocial', 'Ações']}
        linhas={paginaItens.map((acidente) => {
          const expirado = acidenteService.prazoExpirado(acidente);
          return (
            <tr key={acidente.id}>
              <td>
                <div className="lista-tabela-principal">
                  <span className="lista-tabela-titulo">{formatDate(acidente.dataAcidente)}</span>
                  <span className="lista-tabela-subtitulo">
                    {formatHora(acidente.horaAcidente)} · {acidente.localAcidente}
                  </span>
                </div>
              </td>
              <td>
                <Link className="lista-tabela-titulo" to={`/colaboradores/${acidente.colaboradorId}`}>
                  {nomePorId(acidente.colaboradorId)}
                </Link>
              </td>
              <td>
                <div className="lista-tabela-principal">
                  <span className="lista-tabela-texto">{LABEL_TIPO_ACIDENTE[acidente.tipoAcidente]}</span>
                  <span className="lista-tabela-subtitulo">{LABEL_TIPO_CAT[acidente.tipoCat]}</span>
                </div>
              </td>
              <td>
                <div className="lista-tabela-principal">
                  <span className="lista-tabela-texto">{LABEL_TIPO_LESAO[acidente.tipoLesao]}</span>
                  <span className="lista-tabela-subtitulo">
                    {LABEL_PARTE_ATINGIDA[acidente.parteAtingida]}
                  </span>
                </div>
              </td>
              <td>
                <div className="d-flex flex-wrap gap-1">
                  {acidente.obito ? (
                    <Badge estilo="design" label="Óbito" variant="dark" />
                  ) : null}
                  <Badge
                    estilo="design"
                    label={expirado ? 'Prazo expirado' : 'No prazo'}
                    variant={expirado ? 'danger' : 'success'}
                  />
                </div>
              </td>
              <td>
                <CelulaCatDoAcidente
                  acidente={acidente}
                  evento={eventoDoAcidente(acidente.id)}
                  onGerar={(id) => void gerarCat(id)}
                  gerando={gerandoId === acidente.id}
                />
              </td>
              <td>
                <MenuAcoes
                  rotulo={`Ações do acidente de ${nomePorId(acidente.colaboradorId)}`}
                  itens={[
                    {
                      label: 'Editar',
                      icone: iconPencil,
                      onClick: () =>
                        abrirModalAcidente({ colaboradores, acidente, aoConcluir: recarregar }),
                    },
                    ...(isAdmin()
                      ? [
                          {
                            label: 'Remover',
                            icone: iconTrash,
                            variante: 'perigo' as const,
                            onClick: () => void remover(acidente),
                          },
                        ]
                      : []),
                  ]}
                />
              </td>
            </tr>
          );
        })}
        vazio={
          acidentes.length === 0
            ? 'Nenhum acidente registrado.'
            : 'Nenhum acidente corresponde ao filtro aplicado.'
        }
        rodape={
          <Paginacao
            pagina={paginaAtual}
            totalPaginas={totalPaginas}
            totalItens={visiveis.length}
            inicio={inicioExibicao}
            fim={fimExibicao}
            onChange={setPagina}
          />
        }
      />
    </>
  );
};
