import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
  type InvalidEvent,
} from 'react';
import { Link } from 'react-router-dom';
import iconCheck from '../../assets/icons/menu-check.svg';
import iconPencil from '../../assets/icons/menu-pencil.svg';
import iconSearch from '../../assets/icons/search-magnifier.svg';
import iconTrash from '../../assets/icons/menu-trash.svg';
import { colaboradorService } from '../../services/colaboradorService';
import { eventoService } from '../../services/eventoService';
import {
  LABEL_CLASSIFICACAO,
  LABEL_TIPO_RISCO,
  VARIANT_CLASSIFICACAO,
  opcoesDe,
} from '../../services/labels';
import { riscoService, type RiscoFormData } from '../../services/riscoService';
import { isAdmin } from '../../state/session';
import type { Colaborador } from '../../types/colaborador';
import type { EventoESocial } from '../../types/evento';
import {
  TIPOS_RISCO,
  calcularNivelRisco,
  classificarRisco,
  type ClassificacaoRisco,
  type Risco,
} from '../../types/risco';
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
import { readNumber, readString, SelectField, TextareaField } from '../formFields';
import { openConfirm, openFormModal } from '../modal';
import { showToast } from '../toast';

const ITENS_POR_PAGINA = 5;

const ESCALA = [1, 2, 3, 4, 5].map((valor) => ({ value: valor, label: String(valor) }));

const CLASSIFICACOES: readonly ClassificacaoRisco[] = ['BAIXO', 'MODERADO', 'ALTO', 'CRITICO'];

type FiltroClassificacao = 'todos' | ClassificacaoRisco;

const OPCOES_FILTRO = [
  { valor: 'todos' as const, label: 'Todos' },
  ...CLASSIFICACOES.map((classificacao) => ({
    valor: classificacao,
    label: LABEL_CLASSIFICACAO[classificacao],
  })),
];

const CamposRisco = ({ risco }: { risco?: Risco }) => {
  const [erroDescricao, setErroDescricao] = useState('');
  const [erroTipo, setErroTipo] = useState('');
  const [erroSeveridade, setErroSeveridade] = useState('');
  const [erroProbabilidade, setErroProbabilidade] = useState('');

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
    };

  const onInputDescricao = (event: FormEvent<HTMLTextAreaElement>): void => {
    event.currentTarget.setCustomValidity('');
    if (event.currentTarget.value.trim()) setErroDescricao('');
  };

  const onInvalidDescricao = (event: InvalidEvent<HTMLTextAreaElement>): void => {
    event.preventDefault();
    setErroDescricao(event.currentTarget.validationMessage || 'Informe a descrição do risco.');
  };

  return (
    <>
      <TextareaField
        name="descricao"
        label="Descrição do risco"
        col={12}
        required
        rows={3}
        maxlength={500}
        value={risco?.descricao}
        placeholder="Descreva o perigo ou agente identificado no ambiente"
        error={erroDescricao}
        onInput={onInputDescricao}
        onInvalid={onInvalidDescricao}
      />
      <SelectField
        name="tipo"
        label="Tipo (natureza do agente)"
        col={12}
        required
        options={opcoesDe(TIPOS_RISCO, LABEL_TIPO_RISCO)}
        value={risco?.tipo}
        error={erroTipo}
        onChange={onChangeSelect(setErroTipo)}
        onInvalid={onInvalidSelect(setErroTipo)}
      />
      <SelectField
        name="severidade"
        label="Severidade"
        col={12}
        required
        options={ESCALA}
        value={risco?.severidade}
        help="1 = dano leve · 5 = dano catastrófico."
        error={erroSeveridade}
        onChange={onChangeSelect(setErroSeveridade)}
        onInvalid={onInvalidSelect(setErroSeveridade)}
      />
      <SelectField
        name="probabilidade"
        label="Probabilidade"
        col={12}
        required
        options={ESCALA}
        value={risco?.probabilidade}
        help="1 = improvável · 5 = frequente."
        error={erroProbabilidade}
        onChange={onChangeSelect(setErroProbabilidade)}
        onInvalid={onInvalidSelect(setErroProbabilidade)}
      />
    </>
  );
};

const lerRiscoForm = (form: HTMLFormElement): RiscoFormData => ({
  descricao: readString(form, 'descricao'),
  tipo: readString(form, 'tipo') as RiscoFormData['tipo'],
  severidade: readNumber(form, 'severidade'),
  probabilidade: readNumber(form, 'probabilidade'),
});

const abrirModalRisco = (risco: Risco | undefined, aoConcluir: () => Promise<void>): void => {
  openFormModal({
    titulo: risco ? 'Editar risco' : 'Novo risco',
    subtitulo: risco
      ? (() => {
          const nivel = calcularNivelRisco(risco);
          return `${LABEL_TIPO_RISCO[risco.tipo]} · Nível ${nivel} · ${LABEL_CLASSIFICACAO[classificarRisco(nivel)]}`;
        })()
      : undefined,
    estilo: 'design',
    campos: <CamposRisco risco={risco} />,
    confirmLabel: risco ? 'Salvar dados' : 'Cadastrar',
    onConfirm: async (form) => {
      const dados = lerRiscoForm(form);
      if (risco) {
        await riscoService.atualizar(risco.id, dados);
        showToast('Risco atualizado.');
      } else {
        await riscoService.criar(dados);
        showToast('Risco cadastrado no inventário.');
      }
      await aoConcluir();
    },
  });
};

const CamposExposicao = ({
  colaboradores,
}: {
  colaboradores: Colaborador[];
}) => {
  const [erroColaborador, setErroColaborador] = useState('');

  return (
    <>
      <p className="form-dialog-message">
        O S-2240 registra as condições ambientais a que o trabalhador está exposto.
      </p>
      <SelectField
        name="colaboradorId"
        label="Trabalhador exposto"
        col={12}
        required
        options={colaboradores
          .filter(colaboradorService.ativo)
          .map((colaborador) => ({ value: colaborador.id, label: colaborador.nome }))}
        error={erroColaborador}
        onChange={(event) => {
          event.currentTarget.setCustomValidity('');
          if (event.currentTarget.value) setErroColaborador('');
        }}
        onInvalid={(event) => {
          event.preventDefault();
          setErroColaborador(event.currentTarget.validationMessage || 'Selecione um trabalhador.');
        }}
      />
    </>
  );
};

const abrirModalExposicao = (
  risco: Risco,
  colaboradores: Colaborador[],
  aoConcluir: () => Promise<void>,
): void => {
  openFormModal({
    titulo: 'Gerar evento S-2240',
    subtitulo: risco.descricao,
    estilo: 'design',
    confirmLabel: 'Gerar evento',
    campos: <CamposExposicao colaboradores={colaboradores} />,
    onConfirm: async (form) => {
      await eventoService.gerarDeRisco(risco.id, readString(form, 'colaboradorId'));
      showToast('Evento S-2240 gerado e validado contra o schema.');
      await aoConcluir();
    },
  });
};

const CelulaEventoDoRisco = ({
  quantidade,
  onGerar,
}: {
  quantidade: number;
  onGerar: () => void;
}) => {
  if (quantidade > 0) {
    return (
      <Link to="/esocial" className="text-decoration-none">
        <Badge
          estilo="design"
          label={`S-2240 · ${quantidade} evento${quantidade > 1 ? 's' : ''}`}
          variant="info"
        />
      </Link>
    );
  }

  return (
    <button
      type="button"
      className="form-dialog-btn form-dialog-btn-primary form-dialog-btn-sm"
      onClick={onGerar}
    >
      Gerar S-2240
    </button>
  );
};

export const RiscoPage = () => {
  useDocumentTitle('Riscos');
  const [riscos, setRiscos] = useState<Risco[]>([]);
  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const [eventos, setEventos] = useState<EventoESocial[]>([]);
  const [filtro, setFiltro] = useState<FiltroClassificacao>('todos');
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async (): Promise<void> => {
    const [listaRiscos, listaColaboradores, listaEventos] = await Promise.all([
      riscoService.listar(),
      colaboradorService.listar(),
      eventoService.listar(),
    ]);
    setRiscos(listaRiscos);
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

  if (erro) return <PageError titulo="Riscos" mensagem={erro} />;
  if (carregando) return <Loading variant="lista" />;

  const eventosDoRisco = (riscoId: string): EventoESocial[] =>
    eventos.filter((evento) => evento.riscoId === riscoId);

  const visiveis = riscos
    .filter((risco) => {
      if (filtro === 'todos') return true;
      return classificarRisco(calcularNivelRisco(risco)) === filtro;
    })
    .filter((risco) => {
      const termo = busca.trim().toLowerCase();
      if (!termo) return true;
      const descricao = risco.descricao.toLowerCase();
      const tipo = LABEL_TIPO_RISCO[risco.tipo].toLowerCase();
      return descricao.includes(termo) || tipo.includes(termo);
    });

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / ITENS_POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const inicioIndice = (paginaAtual - 1) * ITENS_POR_PAGINA;
  const paginaItens = visiveis.slice(inicioIndice, inicioIndice + ITENS_POR_PAGINA);
  const inicioExibicao = visiveis.length === 0 ? 0 : inicioIndice + 1;
  const fimExibicao = Math.min(inicioIndice + ITENS_POR_PAGINA, visiveis.length);

  const remover = async (risco: Risco): Promise<void> => {
    const confirmado = await openConfirm({
      titulo: 'Remover risco',
      subtitulo: risco.descricao,
      mensagem: 'Excluir este risco remove o registro do inventário do PGR. Essa ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
      cancelLabel: 'Cancelar',
      variant: 'danger',
      estilo: 'design',
    });
    if (!confirmado) return;
    await riscoService.remover(risco.id);
    showToast('Risco removido.');
    await recarregar();
  };

  return (
    <>
      <PageHeader
        titulo="Riscos"
        subtitulo="Inventário de riscos do PGR — nível = severidade × probabilidade (matriz 5×5 da NR-01)."
        acoes={
          <>
            <Link className="form-dialog-btn form-dialog-btn-text" to="/pgr">
              Ver relatório
            </Link>
            <button
              type="button"
              className="form-dialog-btn form-dialog-btn-primary"
              onClick={() => abrirModalRisco(undefined, recarregar)}
            >
              Novo risco
            </button>
          </>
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
              placeholder="Buscar por descrição ou tipo"
              aria-label="Buscar risco"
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
            ariaLabel="Filtrar por classificação"
          />
        </div>
      </div>

      <Table
        estilo="design"
        colunas={['Risco', 'Severidade', 'Probabilidade', 'Nível', 'Classificação', 'eSocial', 'Ações']}
        linhas={paginaItens.map((risco) => {
          const nivel = calcularNivelRisco(risco);
          const classificacao = classificarRisco(nivel);
          const gerados = eventosDoRisco(risco.id).length;
          return (
            <tr key={risco.id}>
              <td>
                <div className="lista-tabela-principal">
                  <span className="lista-tabela-titulo">{risco.descricao}</span>
                  <span className="lista-tabela-subtitulo">{LABEL_TIPO_RISCO[risco.tipo]}</span>
                </div>
              </td>
              <td>
                <span className="lista-tabela-texto">{risco.severidade}</span>
              </td>
              <td>
                <span className="lista-tabela-texto">{risco.probabilidade}</span>
              </td>
              <td>
                <span className="lista-tabela-texto">{nivel}</span>
              </td>
              <td>
                <Badge
                  estilo="design"
                  label={LABEL_CLASSIFICACAO[classificacao]}
                  variant={VARIANT_CLASSIFICACAO[classificacao]}
                />
              </td>
              <td>
                <CelulaEventoDoRisco
                  quantidade={gerados}
                  onGerar={() => abrirModalExposicao(risco, colaboradores, recarregar)}
                />
              </td>
              <td>
                <MenuAcoes
                  rotulo={`Ações do risco ${risco.descricao}`}
                  itens={[
                    {
                      label: 'Editar',
                      icone: iconPencil,
                      onClick: () => abrirModalRisco(risco, recarregar),
                    },
                    {
                      label: 'Gerar S-2240',
                      icone: iconCheck,
                      onClick: () => abrirModalExposicao(risco, colaboradores, recarregar),
                    },
                    ...(isAdmin()
                      ? [
                          {
                            label: 'Remover',
                            icone: iconTrash,
                            variante: 'perigo' as const,
                            onClick: () => void remover(risco),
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
          riscos.length === 0
            ? 'Nenhum risco no inventário. O PGR começa pelo levantamento dos perigos do ambiente.'
            : 'Nenhum risco corresponde ao filtro aplicado.'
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
