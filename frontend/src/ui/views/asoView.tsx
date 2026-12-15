import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type FormEvent,
  type InvalidEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { asoService, type AsoFormData } from '../../services/asoService';
import { colaboradorService } from '../../services/colaboradorService';
import { mensagemDataInvalida } from '../../services/documentos';
import { eventoService } from '../../services/eventoService';
import {
  formatCrm,
  formatDate,
  hojeInput,
  maskCrm,
  mensagemCrmInvalido,
  toDateInput,
} from '../../services/format';
import {
  LABEL_RESULTADO_ASO,
  LABEL_STATUS_EVENTO,
  LABEL_TIPO_EXAME,
  VARIANT_RESULTADO_ASO,
  VARIANT_STATUS_EVENTO,
  opcoesDe,
} from '../../services/labels';
import { isAdmin } from '../../state/session';
import { RESULTADOS_ASO, TIPOS_EXAME, type Aso, type ResultadoAso } from '../../types/aso';
import type { Colaborador } from '../../types/colaborador';
import type { EventoESocial } from '../../types/evento';
import iconPencil from '../../assets/icons/menu-pencil.svg';
import iconSearch from '../../assets/icons/search-magnifier.svg';
import iconTrash from '../../assets/icons/menu-trash.svg';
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
import { readString, SelectField, TextField } from '../formFields';
import { openConfirm, openFormModal } from '../modal';
import { showToast } from '../toast';

const ITENS_POR_PAGINA = 5;

const OPCOES_FILTRO = [
  { valor: 'todos', label: 'Todos' },
  ...RESULTADOS_ASO.map((resultado) => ({
    valor: resultado,
    label: LABEL_RESULTADO_ASO[resultado],
  })),
] as const;

type FiltroResultado = 'todos' | ResultadoAso;

const opcoesColaborador = (colaboradores: Colaborador[]) =>
  colaboradores.map((colaborador) => ({
    value: colaborador.id,
    label: colaboradorService.ativo(colaborador)
      ? colaborador.nome
      : `${colaborador.nome} (desligado)`,
  }));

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

const aplicarValidacaoData = (input: HTMLInputElement): string => {
  input.setCustomValidity('');
  const mensagem = mensagemDataInvalida(input);
  input.setCustomValidity(mensagem);
  return mensagem;
};

const CamposAso = ({
  colaboradores,
  aso,
  colaboradorFixo,
}: {
  colaboradores: Colaborador[];
  aso?: Aso;
  colaboradorFixo?: string;
}) => {
  const [erroColaborador, setErroColaborador] = useState('');
  const [erroTipoExame, setErroTipoExame] = useState('');
  const [erroResultado, setErroResultado] = useState('');
  const [erroDataExame, setErroDataExame] = useState('');
  const [erroCrm, setErroCrm] = useState('');
  const [erroMedico, setErroMedico] = useState('');

  const onInvalidSelect =
    (setErro: (mensagem: string) => void) =>
    (event: InvalidEvent<HTMLSelectElement>): void => {
      event.preventDefault();
      setErro(event.currentTarget.validationMessage || 'Selecione uma opção.');
    };

  const onChangeSelect =
    (setErro: (mensagem: string) => void) =>
    (event: ChangeEvent<HTMLSelectElement>): void => {
      event.currentTarget.setCustomValidity('');
      if (event.currentTarget.value) setErro('');
      // Trocar o tipo pode validar de novo a regra data×admissão no servidor.
      if (event.currentTarget.name === 'tipoExame') {
        const dataExame = event.currentTarget.form?.elements.namedItem('dataExame');
        if (dataExame instanceof HTMLInputElement) {
          dataExame.setCustomValidity('');
          setErroDataExame(aplicarValidacaoData(dataExame));
        }
      }
    };

  const onInputData = (event: FormEvent<HTMLInputElement>): void => {
    setErroDataExame(aplicarValidacaoData(event.currentTarget));
  };

  const onBlurData = (event: FocusEvent<HTMLInputElement>): void => {
    setErroDataExame(aplicarValidacaoData(event.currentTarget));
  };

  const onInvalidData = (event: InvalidEvent<HTMLInputElement>): void => {
    event.preventDefault();
    setErroDataExame(event.currentTarget.validationMessage || 'Informe uma data válida.');
  };

  const onInputCrm = (event: FormEvent<HTMLInputElement>): void => {
    const mensagem = aplicarMascaraCrm(event.currentTarget);
    const completo = /^CRM-[A-Z]{2} \d{1,10}$/.test(event.currentTarget.value);
    setErroCrm(completo ? mensagem : '');
  };

  const onBlurCrm = (event: FocusEvent<HTMLInputElement>): void => {
    setErroCrm(aplicarMascaraCrm(event.currentTarget));
  };

  const onInvalidCrm = (event: InvalidEvent<HTMLInputElement>): void => {
    event.preventDefault();
    setErroCrm(event.currentTarget.validationMessage || mensagemCrmInvalido(event.currentTarget.value));
  };

  const onInputMedico = (event: FormEvent<HTMLInputElement>): void => {
    event.currentTarget.setCustomValidity('');
    if (event.currentTarget.value.trim()) setErroMedico('');
  };

  const onInvalidMedico = (event: InvalidEvent<HTMLInputElement>): void => {
    event.preventDefault();
    setErroMedico(event.currentTarget.validationMessage || 'Informe o nome do médico.');
  };

  return (
    <>
      {colaboradorFixo ? (
        <input type="hidden" name="colaboradorId" value={colaboradorFixo} />
      ) : (
        <SelectField
          name="colaboradorId"
          label="Colaborador"
          col={12}
          required
          options={opcoesColaborador(colaboradores)}
          value={aso?.colaboradorId}
          disabled={Boolean(aso)}
          help={aso ? 'O colaborador do ASO não pode ser alterado.' : undefined}
          error={erroColaborador}
          onChange={onChangeSelect(setErroColaborador)}
          onInvalid={onInvalidSelect(setErroColaborador)}
        />
      )}
      <SelectField
        name="tipoExame"
        label="Tipo de exame"
        col={12}
        required
        options={opcoesDe(TIPOS_EXAME, LABEL_TIPO_EXAME)}
        value={aso?.tipoExame}
        error={erroTipoExame}
        onChange={onChangeSelect(setErroTipoExame)}
        onInvalid={onInvalidSelect(setErroTipoExame)}
      />
      <SelectField
        name="resultado"
        label="Resultado"
        col={12}
        required
        options={opcoesDe(RESULTADOS_ASO, LABEL_RESULTADO_ASO)}
        value={aso?.resultado}
        error={erroResultado}
        onChange={onChangeSelect(setErroResultado)}
        onInvalid={onInvalidSelect(setErroResultado)}
      />
      <TextField
        name="dataExame"
        label="Data do exame"
        type="date"
        col={12}
        required
        max={hojeInput()}
        value={aso ? toDateInput(aso.dataExame) : hojeInput()}
        error={erroDataExame}
        onInput={onInputData}
        onBlur={onBlurData}
        onInvalid={onInvalidData}
      />
      <TextField
        name="crm"
        label="CRM"
        col={12}
        required
        maxlength={17}
        autoComplete="off"
        placeholder="CRM-PE 12345"
        value={aso?.crm ? maskCrm(aso.crm) : ''}
        error={erroCrm}
        onInput={onInputCrm}
        onBlur={onBlurCrm}
        onInvalid={onInvalidCrm}
      />
      <TextField
        name="medico"
        label="Médico responsável"
        col={12}
        required
        value={aso?.medico}
        error={erroMedico}
        onInput={onInputMedico}
        onInvalid={onInvalidMedico}
      />
    </>
  );
};

const lerAsoForm = (form: HTMLFormElement, colaboradorId?: string): AsoFormData => ({
  colaboradorId: colaboradorId ?? readString(form, 'colaboradorId'),
  tipoExame: readString(form, 'tipoExame') as AsoFormData['tipoExame'],
  resultado: readString(form, 'resultado') as AsoFormData['resultado'],
  dataExame: readString(form, 'dataExame'),
  medico: readString(form, 'medico'),
  crm: readString(form, 'crm'),
});

export interface ModalAsoOptions {
  colaboradores: Colaborador[];
  aso?: Aso;
  colaboradorId?: string;
  aoConcluir: () => Promise<void> | void;
}

export const abrirModalAso = ({
  colaboradores,
  aso,
  colaboradorId,
  aoConcluir,
}: ModalAsoOptions): void => {
  openFormModal({
    titulo: aso ? 'Editar ASO' : 'Registrar ASO',
    subtitulo: aso
      ? `${LABEL_TIPO_EXAME[aso.tipoExame]} · ${formatDate(aso.dataExame)}`
      : undefined,
    estilo: 'design',
    campos: <CamposAso colaboradores={colaboradores} aso={aso} colaboradorFixo={aso ? undefined : colaboradorId} />,
    confirmLabel: aso ? 'Salvar dados' : 'Registrar',
    onConfirm: async (form) => {
      const dados = lerAsoForm(form, aso?.colaboradorId ?? colaboradorId);
      if (aso) {
        await asoService.atualizar(aso.id, dados);
        showToast('ASO atualizado.');
      } else {
        await asoService.criar(dados);
        showToast('ASO registrado.');
      }
      await aoConcluir();
    },
  });
};

export const CelulaEventoDoAso = ({
  aso,
  evento,
  onGerar,
  gerando,
}: {
  aso: Aso;
  evento?: EventoESocial;
  onGerar: (id: string) => void;
  gerando: boolean;
}) => {
  if (evento) {
    return (
      <Link to="/esocial" className="text-decoration-none">
        <Badge
          estilo="design"
          label={`S-2220 ${LABEL_STATUS_EVENTO[evento.status]}`}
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
      onClick={() => onGerar(aso.id)}
    >
      Gerar S-2220
    </button>
  );
};

export const AsoPage = () => {
  useDocumentTitle('ASOs');
  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const [asos, setAsos] = useState<Aso[]>([]);
  const [eventos, setEventos] = useState<EventoESocial[]>([]);
  const [filtro, setFiltro] = useState<FiltroResultado>('todos');
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(1);
  const [gerandoId, setGerandoId] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async (): Promise<void> => {
    const [listaColaboradores, listaAsos, listaEventos] = await Promise.all([
      colaboradorService.listar(),
      asoService.listar(),
      eventoService.listar(),
    ]);
    setColaboradores(listaColaboradores);
    setAsos(listaAsos);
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

  if (erro) return <PageError titulo="ASOs" mensagem={erro} />;
  if (carregando) return <Loading variant="lista" />;

  const nomePorId = (id: string): string =>
    colaboradores.find((colaborador) => colaborador.id === id)?.nome ?? 'Colaborador removido';

  const eventoDoAso = (asoId: string): EventoESocial | undefined =>
    eventos.find((evento) => evento.asoId === asoId);

  const visiveis = asos
    .filter((aso) => (filtro === 'todos' ? true : aso.resultado === filtro))
    .filter((aso) => {
      const termo = busca.trim().toLowerCase();
      if (!termo) return true;
      const nome = nomePorId(aso.colaboradorId).toLowerCase();
      const medico = aso.medico.toLowerCase();
      const tipo = LABEL_TIPO_EXAME[aso.tipoExame].toLowerCase();
      const crm = aso.crm.toLowerCase();
      return nome.includes(termo) || medico.includes(termo) || tipo.includes(termo) || crm.includes(termo);
    });

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / ITENS_POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const inicioIndice = (paginaAtual - 1) * ITENS_POR_PAGINA;
  const paginaItens = visiveis.slice(inicioIndice, inicioIndice + ITENS_POR_PAGINA);
  const inicioExibicao = visiveis.length === 0 ? 0 : inicioIndice + 1;
  const fimExibicao = Math.min(inicioIndice + ITENS_POR_PAGINA, visiveis.length);

  const gerarEvento = async (asoId: string): Promise<void> => {
    setGerandoId(asoId);
    try {
      const evento = await eventoService.gerarDeAso(asoId);
      showToast(`Evento ${evento.tipoEvento.replace('_', '-')} gerado e validado contra o schema.`);
      await recarregar();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Não foi possível gerar o evento.', 'danger');
    } finally {
      setGerandoId(null);
    }
  };

  const remover = async (aso: Aso): Promise<void> => {
    const confirmado = await openConfirm({
      titulo: 'Remover ASO',
      subtitulo: `${nomePorId(aso.colaboradorId)} · ${formatDate(aso.dataExame)}`,
      mensagem:
        'Excluir o ASO remove o registro do prontuário ocupacional. Essa ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
      cancelLabel: 'Cancelar',
      variant: 'danger',
      estilo: 'design',
    });
    if (!confirmado) return;
    await asoService.remover(aso.id);
    showToast('ASO removido.');
    await recarregar();
  };

  return (
    <>
      <PageHeader
        titulo="ASOs"
        subtitulo="Atestados de Saúde Ocupacional e os eventos S-2220 correspondentes."
        acoes={
          <button
            type="button"
            className="form-dialog-btn form-dialog-btn-primary"
            onClick={() => abrirModalAso({ colaboradores, aoConcluir: recarregar })}
          >
            Registrar ASO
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
              placeholder="Buscar por colaborador, médico ou tipo"
              aria-label="Buscar ASO"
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
            ariaLabel="Filtrar por resultado"
          />
        </div>
      </div>

      <Table
        estilo="design"
        colunas={['Colaborador', 'Tipo', 'Data do exame', 'Resultado', 'Médico', 'eSocial', 'Ações']}
        linhas={paginaItens.map((aso) => (
          <tr key={aso.id}>
            <td>
              <Link className="lista-tabela-titulo" to={`/colaboradores/${aso.colaboradorId}`}>
                {nomePorId(aso.colaboradorId)}
              </Link>
            </td>
            <td>
              <span className="lista-tabela-texto">{LABEL_TIPO_EXAME[aso.tipoExame]}</span>
            </td>
            <td>
              <span className="lista-tabela-texto">{formatDate(aso.dataExame)}</span>
            </td>
            <td>
              <Badge
                estilo="design"
                label={LABEL_RESULTADO_ASO[aso.resultado]}
                variant={VARIANT_RESULTADO_ASO[aso.resultado]}
              />
            </td>
            <td>
              <div className="lista-tabela-principal">
                <span className="lista-tabela-texto">{aso.medico}</span>
                <span className="lista-tabela-subtitulo">{formatCrm(aso.crm)}</span>
              </div>
            </td>
            <td>
              <CelulaEventoDoAso
                aso={aso}
                evento={eventoDoAso(aso.id)}
                onGerar={(id) => void gerarEvento(id)}
                gerando={gerandoId === aso.id}
              />
            </td>
            <td>
              <MenuAcoes
                rotulo={`Ações do ASO de ${nomePorId(aso.colaboradorId)}`}
                itens={[
                  {
                    label: 'Editar',
                    icone: iconPencil,
                    onClick: () => abrirModalAso({ colaboradores, aso, aoConcluir: recarregar }),
                  },
                  ...(isAdmin()
                    ? [
                        {
                          label: 'Remover',
                          icone: iconTrash,
                          variante: 'perigo' as const,
                          onClick: () => void remover(aso),
                        },
                      ]
                    : []),
                ]}
              />
            </td>
          </tr>
        ))}
        vazio={
          asos.length === 0
            ? 'Nenhum ASO registrado até agora.'
            : 'Nenhum ASO corresponde ao filtro aplicado.'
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
