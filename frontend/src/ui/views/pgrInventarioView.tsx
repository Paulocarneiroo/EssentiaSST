import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import iconSearch from '../../assets/icons/search-magnifier.svg';
import { relatorioApi } from '../../api/relatorioApi';
import { formatCnpj, formatDateTime } from '../../services/format';
import { LABEL_CLASSIFICACAO, LABEL_TIPO_RISCO, VARIANT_CLASSIFICACAO } from '../../services/labels';
import type { RelatorioPGR } from '../../types/relatorio';
import { type ClassificacaoRisco } from '../../types/risco';
import {
  Badge,
  CardTabela,
  FiltroSelect,
  Loading,
  PageError,
  PageHeader,
  Paginacao,
  Table,
  useDocumentTitle,
} from '../components';

const ITENS_POR_PAGINA = 5;

const CLASSIFICACOES: readonly ClassificacaoRisco[] = ['CRITICO', 'ALTO', 'MODERADO', 'BAIXO'];

type FiltroClassificacao = 'todos' | ClassificacaoRisco;

const OPCOES_FILTRO = [
  { valor: 'todos' as const, label: 'Todos' },
  ...CLASSIFICACOES.map((classificacao) => ({
    valor: classificacao,
    label: LABEL_CLASSIFICACAO[classificacao],
  })),
];

export const PgrInventarioPage = () => {
  useDocumentTitle('Inventário PGR');
  const [relatorio, setRelatorio] = useState<RelatorioPGR | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<FiltroClassificacao>('todos');
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    let ativo = true;
    void relatorioApi
      .pgrJson()
      .then((dados) => {
        if (ativo) setRelatorio(dados);
      })
      .catch((error: unknown) => {
        if (!ativo) return;
        setErro(error instanceof Error ? error.message : 'Não foi possível carregar esta página.');
      });
    return () => {
      ativo = false;
    };
  }, []);

  if (erro) return <PageError titulo="Inventário PGR" mensagem={erro} />;
  if (!relatorio) return <Loading variant="lista" />;

  const { empresa, itens } = relatorio;

  const visiveis = itens
    .filter((item) => (filtro === 'todos' ? true : item.classificacao === filtro))
    .filter((item) => {
      const termo = busca.trim().toLowerCase();
      if (!termo) return true;
      const descricao = item.descricao.toLowerCase();
      const tipo = LABEL_TIPO_RISCO[item.tipo].toLowerCase();
      const medidas = item.medidasControle.join(' ').toLowerCase();
      return descricao.includes(termo) || tipo.includes(termo) || medidas.includes(termo);
    });

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / ITENS_POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const inicioIndice = (paginaAtual - 1) * ITENS_POR_PAGINA;
  const paginaItens = visiveis.slice(inicioIndice, inicioIndice + ITENS_POR_PAGINA);
  const inicioExibicao = visiveis.length === 0 ? 0 : inicioIndice + 1;
  const fimExibicao = Math.min(inicioIndice + ITENS_POR_PAGINA, visiveis.length);

  return (
    <>
      <PageHeader
        titulo="Inventário e medidas"
        subtitulo={`Priorização NR-01 · ${empresa.razaoSocial} · CNPJ ${formatCnpj(empresa.cnpj)} · Gerado em ${formatDateTime(relatorio.geradoEm)}`}
        voltar={{ href: '/pgr', label: 'Relatório PGR' }}
        acoes={
          <Link className="form-dialog-btn form-dialog-btn-primary" to="/riscos">
            Gerenciar riscos
          </Link>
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
              placeholder="Buscar por descrição, tipo ou medida"
              aria-label="Buscar risco no inventário"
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

      <CardTabela titulo="Inventário priorizado e medidas de controle (NR-01)">
        <Table
          estilo="design"
          colunas={['Risco', 'Sev. × Prob.', 'Nível', 'Classificação', 'Medidas sugeridas']}
          linhas={paginaItens.map((item) => (
            <tr key={item.id}>
              <td>
                <div className="lista-tabela-principal">
                  <span className="lista-tabela-titulo">{item.descricao}</span>
                  <span className="lista-tabela-subtitulo">{LABEL_TIPO_RISCO[item.tipo]}</span>
                </div>
              </td>
              <td>
                <span className="lista-tabela-texto">
                  {item.severidade} × {item.probabilidade}
                </span>
              </td>
              <td>
                <span className="lista-tabela-texto">{item.nivelRisco}</span>
              </td>
              <td>
                <Badge
                  estilo="design"
                  label={LABEL_CLASSIFICACAO[item.classificacao]}
                  variant={VARIANT_CLASSIFICACAO[item.classificacao]}
                />
              </td>
              <td>
                <ul className="medidas-list">
                  {item.medidasControle.map((medida) => (
                    <li key={medida}>{medida}</li>
                  ))}
                </ul>
              </td>
            </tr>
          ))}
          vazio={
            itens.length === 0
              ? 'Nenhum risco inventariado. Cadastre os riscos para gerar o PGR.'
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
      </CardTabela>

      <p className="detalhe-motivo mt-3 mb-0">
        As medidas são uma sugestão automática na hierarquia da NR-01 e não substituem a avaliação do
        responsável técnico.
      </p>
    </>
  );
};
