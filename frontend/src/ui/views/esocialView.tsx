import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import iconCheck from '../../assets/icons/menu-check.svg';
import iconSearch from '../../assets/icons/search-magnifier.svg';
import iconTrash from '../../assets/icons/menu-trash.svg';
import { colaboradorService } from '../../services/colaboradorService';
import { eventoService } from '../../services/eventoService';
import { formatDateTime } from '../../services/format';
import {
  LABEL_AMBIENTE,
  LABEL_STATUS_EVENTO,
  LABEL_TIPO_EVENTO,
  SIGLA_TIPO_EVENTO,
  VARIANT_AMBIENTE,
  VARIANT_STATUS_EVENTO,
} from '../../services/labels';
import { isAdmin } from '../../state/session';
import type { Colaborador } from '../../types/colaborador';
import { STATUS_EVENTO, type EventoESocial, type StatusEventoESocial } from '../../types/evento';
import {
  Badge,
  FiltroSelect,
  Loading,
  MenuAcoes,
  type MenuAcaoItem,
  PageError,
  PageHeader,
  Paginacao,
  Table,
  useDocumentTitle,
} from '../components';
import { baixarArquivo } from '../html';
import { openConfirm, openInfoModal } from '../modal';
import { showToast, toastErro } from '../toast';

const ITENS_POR_PAGINA = 5;

type FiltroStatus = 'todos' | StatusEventoESocial;

const OPCOES_FILTRO = [
  { valor: 'todos' as const, label: 'Todos' },
  ...STATUS_EVENTO.map((status) => ({
    valor: status,
    label: LABEL_STATUS_EVENTO[status],
  })),
];

const origem = (evento: EventoESocial): string => {
  if (evento.asoId) return 'ASO (monitoramento da saúde)';
  if (evento.acidenteId) return 'Acidente de trabalho';
  if (evento.riscoId) return 'Risco do PGR';
  return 'Sem fato de origem';
};

const verXml = async (evento: EventoESocial): Promise<void> => {
  const xml = await eventoService.xml(evento.id);
  const arquivo = `${SIGLA_TIPO_EVENTO[evento.tipoEvento]}-${evento.id}.xml`;

  openInfoModal({
    titulo: `XML do evento ${SIGLA_TIPO_EVENTO[evento.tipoEvento]}`,
    tamanho: 'xl',
    corpo: (
      <>
        <p className="text-muted small">
          Payload montado pelo backend conforme o leiaute S-1.2 e validado contra o schema antes de ficar
          apto ao envio.
        </p>
        <pre className="xml-viewer">
          <code>{xml}</code>
        </pre>
      </>
    ),
    acoes: (
      <button
        type="button"
        className="form-dialog-btn form-dialog-btn-primary"
        onClick={() => baixarArquivo(xml, arquivo, 'application/xml')}
      >
        Baixar XML
      </button>
    ),
  });
};

export const ESocialPage = () => {
  useDocumentTitle('eSocial');
  const [eventos, setEventos] = useState<EventoESocial[]>([]);
  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<FiltroStatus>('todos');
  const [pagina, setPagina] = useState(1);
  const [ocupadoId, setOcupadoId] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async (): Promise<void> => {
    const [listaEventos, listaColaboradores] = await Promise.all([
      eventoService.listar(),
      colaboradorService.listar(),
    ]);
    setEventos(listaEventos);
    setColaboradores(listaColaboradores);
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

  if (erro) return <PageError titulo="eSocial" mensagem={erro} />;
  if (carregando) return <Loading variant="lista" />;

  const nomePorId = (id: string | null): string => {
    if (!id) return '—';
    const colaborador = colaboradores.find((item) => item.id === id);
    return colaborador?.nome ?? 'Colaborador removido';
  };

  const ambienteCorrente = eventos[0]?.ambiente;

  const visiveis = eventos
    .filter((evento) => (filtro === 'todos' ? true : evento.status === filtro))
    .filter((evento) => {
      const termo = busca.trim().toLowerCase();
      if (!termo) return true;
      const trabalhador = nomePorId(evento.colaboradorId).toLowerCase();
      const sigla = SIGLA_TIPO_EVENTO[evento.tipoEvento].toLowerCase();
      const tipo = LABEL_TIPO_EVENTO[evento.tipoEvento].toLowerCase();
      const origemTexto = origem(evento).toLowerCase();
      const protocolo = (evento.protocolo ?? '').toLowerCase();
      const status = LABEL_STATUS_EVENTO[evento.status].toLowerCase();
      return (
        trabalhador.includes(termo) ||
        sigla.includes(termo) ||
        tipo.includes(termo) ||
        origemTexto.includes(termo) ||
        protocolo.includes(termo) ||
        status.includes(termo)
      );
    });

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / ITENS_POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const inicioIndice = (paginaAtual - 1) * ITENS_POR_PAGINA;
  const paginaItens = visiveis.slice(inicioIndice, inicioIndice + ITENS_POR_PAGINA);
  const inicioExibicao = visiveis.length === 0 ? 0 : inicioIndice + 1;
  const fimExibicao = Math.min(inicioIndice + ITENS_POR_PAGINA, visiveis.length);

  const enviar = async (evento: EventoESocial): Promise<void> => {
    if (ocupadoId) return;
    const confirmado = await openConfirm({
      titulo: 'Enviar evento',
      subtitulo: `${SIGLA_TIPO_EVENTO[evento.tipoEvento]} · ${nomePorId(evento.colaboradorId)}`,
      mensagem:
        'Confirma o envio deste evento ao eSocial? O status passará a Enviado e o retorno (aceite ou rejeição) será registrado.',
      confirmLabel: 'Enviar',
      cancelLabel: 'Cancelar',
      variant: 'primary',
      estilo: 'design',
    });
    if (!confirmado) return;

    setOcupadoId(evento.id);
    try {
      const atualizado = await eventoService.enviar(evento.id);
      if (atualizado.status === 'ACEITO') {
        showToast(`Evento aceito. Protocolo ${atualizado.protocolo ?? '—'}.`);
      } else {
        showToast(atualizado.mensagemErro ?? 'Evento rejeitado pelo eSocial.', 'danger');
      }
      await recarregar();
    } catch (error) {
      toastErro(error, 'Não foi possível enviar o evento.');
    } finally {
      setOcupadoId(null);
    }
  };

  const reenviar = async (evento: EventoESocial): Promise<void> => {
    if (ocupadoId) return;
    setOcupadoId(evento.id);
    try {
      const atualizado = await eventoService.reenviar(evento.id);
      if (atualizado.status === 'ACEITO') {
        showToast(`Reenvio aceito. Protocolo ${atualizado.protocolo ?? '—'}.`);
      } else {
        showToast(atualizado.mensagemErro ?? 'Evento rejeitado novamente.', 'danger');
      }
      await recarregar();
    } catch (error) {
      toastErro(error, 'Não foi possível reenviar o evento.');
    } finally {
      setOcupadoId(null);
    }
  };

  const remover = async (evento: EventoESocial): Promise<void> => {
    if (ocupadoId) return;
    const jaTransmitido = evento.status === 'ENVIADO' || evento.status === 'ACEITO';
    const confirmado = await openConfirm({
      titulo: 'Remover evento',
      subtitulo: `${SIGLA_TIPO_EVENTO[evento.tipoEvento]} · ${nomePorId(evento.colaboradorId)}`,
      mensagem: jaTransmitido
        ? 'Isso apaga só o registro local. Um evento já enviado ao eSocial não é cancelado nem retificado automaticamente.'
        : 'O evento será removido da fila local. Você poderá gerá-lo de novo a partir do ASO, acidente ou risco de origem.',
      confirmLabel: 'Remover',
      cancelLabel: 'Cancelar',
      variant: 'danger',
      estilo: 'design',
    });
    if (!confirmado) return;

    setOcupadoId(evento.id);
    try {
      await eventoService.remover(evento.id);
      showToast('Evento removido.');
      await recarregar();
    } catch (error) {
      toastErro(error, 'Não foi possível remover o evento.');
    } finally {
      setOcupadoId(null);
    }
  };

  const acoesDoEvento = (evento: EventoESocial): MenuAcaoItem[] => {
    const itens: MenuAcaoItem[] = [
      {
        label: 'Ver XML',
        icone: iconCheck,
        onClick: () => {
          void verXml(evento).catch((error: unknown) =>
            toastErro(error, 'Não foi possível carregar o XML.'),
          );
        },
      },
    ];

    if (isAdmin() && eventoService.podeEnviar(evento)) {
      itens.push({
        label: ocupadoId === evento.id ? 'Enviando…' : 'Enviar',
        icone: iconCheck,
        variante: 'sucesso',
        onClick: () => void enviar(evento),
      });
    }

    if (isAdmin() && eventoService.podeReenviar(evento)) {
      itens.push({
        label: ocupadoId === evento.id ? 'Reenviando…' : 'Reenviar',
        icone: iconCheck,
        onClick: () => void reenviar(evento),
      });
    }

    if (isAdmin()) {
      itens.push({
        label: 'Remover',
        icone: iconTrash,
        variante: 'perigo',
        onClick: () => void remover(evento),
      });
    }

    return itens;
  };

  return (
    <>
      <PageHeader
        titulo="eSocial"
        subtitulo="Fila de eventos SST (S-2210, S-2220 e S-2240) — pendente, enviado, aceito ou rejeitado."
        acoes={
          ambienteCorrente ? (
            <Badge
              estilo="design"
              label={LABEL_AMBIENTE[ambienteCorrente]}
              variant={VARIANT_AMBIENTE[ambienteCorrente]}
            />
          ) : null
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
              placeholder="Buscar por evento, trabalhador ou protocolo"
              aria-label="Buscar evento eSocial"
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
            ariaLabel="Filtrar por status"
          />
        </div>
      </div>

      <Table
        estilo="design"
        colunas={['Evento', 'Trabalhador', 'Status', 'Retorno', 'Ambiente', 'Envio', 'Ações']}
        linhas={paginaItens.map((evento) => (
          <tr key={evento.id}>
            <td>
              <div className="lista-tabela-principal">
                <span className="lista-tabela-titulo">
                  {SIGLA_TIPO_EVENTO[evento.tipoEvento]}
                </span>
                <span className="lista-tabela-subtitulo">{origem(evento)}</span>
              </div>
            </td>
            <td>
              {evento.colaboradorId ? (
                <Link className="lista-tabela-titulo" to={`/colaboradores/${evento.colaboradorId}`}>
                  {nomePorId(evento.colaboradorId)}
                </Link>
              ) : (
                <span className="lista-tabela-texto">—</span>
              )}
            </td>
            <td>
              <div className="lista-tabela-principal">
                <Badge
                  estilo="design"
                  label={LABEL_STATUS_EVENTO[evento.status]}
                  variant={VARIANT_STATUS_EVENTO[evento.status]}
                />
                {evento.tentativas > 1 ? (
                  <span className="lista-tabela-subtitulo">{evento.tentativas} tentativas</span>
                ) : null}
              </div>
            </td>
            <td>
              {evento.protocolo ? (
                <span className="lista-tabela-texto mono">{evento.protocolo}</span>
              ) : evento.mensagemErro ? (
                <span className="lista-tabela-texto text-danger">{evento.mensagemErro}</span>
              ) : (
                <span className="lista-tabela-subtitulo">—</span>
              )}
            </td>
            <td>
              <Badge
                estilo="design"
                label={evento.ambiente === 'PRODUCAO' ? 'Produção' : 'Homologação'}
                variant={VARIANT_AMBIENTE[evento.ambiente]}
              />
            </td>
            <td>
              <span className="lista-tabela-texto">{formatDateTime(evento.dataEnvio)}</span>
            </td>
            <td>
              <MenuAcoes
                rotulo={`Ações do evento ${SIGLA_TIPO_EVENTO[evento.tipoEvento]}`}
                itens={acoesDoEvento(evento)}
              />
            </td>
          </tr>
        ))}
        vazio={
          eventos.length === 0
            ? 'Nenhum evento gerado. Gere a partir de um ASO, risco ou acidente já cadastrado.'
            : 'Nenhum evento corresponde ao filtro aplicado.'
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
