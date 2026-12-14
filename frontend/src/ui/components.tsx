import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import iconCaretDown from '../assets/icons/filter-caret.svg';
import iconCaretUp from '../assets/icons/filter-caret-up.svg';
import iconDots from '../assets/icons/menu-dots.svg';
import iconCaretLeft from '../assets/icons/page-caret-left.svg';
import iconCaretRight from '../assets/icons/page-caret-right.svg';
import type { Variant } from '../services/labels';

export const useDocumentTitle = (titulo: string): void => {
  useEffect(() => {
    document.title = `${titulo} · EssentiaSST`;
  }, [titulo]);
};

export interface PageHeaderOptions {
  titulo: string;
  subtitulo?: string;
  acoes?: ReactNode;
  voltar?: { href: string; label: string };
}

export const PageHeader = ({ titulo, subtitulo, acoes, voltar }: PageHeaderOptions) => (
  <header className="page-header">
    {voltar ? (
      <Link className="back-link" to={voltar.href}>
        ← {voltar.label}
      </Link>
    ) : null}
    <div className="page-header-row">
      <div>
        <h1>{titulo}</h1>
        {subtitulo ? <p className="text-muted mb-0">{subtitulo}</p> : null}
      </div>
      {acoes ? <div className="page-header-actions">{acoes}</div> : null}
    </div>
  </header>
);

const tomDoBadge = (variant: Variant): string => {
  if (variant === 'success') return 'sucesso';
  if (variant === 'danger') return 'perigo';
  if (variant === 'warning') return 'alerta';
  if (variant === 'primary' || variant === 'info') return 'info';
  return 'neutro';
};

export const Badge = ({
  label,
  variant = 'secondary',
  estilo = 'padrao',
}: {
  label: string;
  variant?: Variant;
  /** Pills suaves do design system (listagens). */
  estilo?: 'padrao' | 'design';
}) =>
  estilo === 'design' ? (
    <span className={`status-pill status-pill-${tomDoBadge(variant)}`}>{label}</span>
  ) : (
    <span className={`badge text-bg-${variant}`}>{label}</span>
  );

export type LoadingVariant = 'lista' | 'dashboard' | 'detalhe' | 'card';

const SkeletonBar = ({ className = '' }: { className?: string }) => (
  <span className={`skeleton-pulse ${className}`.trim()} aria-hidden="true" />
);

const SkeletonHeader = ({ comAcoes = true }: { comAcoes?: boolean }) => (
  <div className="loading-skeleton-header">
    <div className="loading-skeleton-title">
      <SkeletonBar />
      <SkeletonBar />
    </div>
    {comAcoes ? (
      <div className="loading-skeleton-actions">
        <SkeletonBar />
      </div>
    ) : null}
  </div>
);

const SkeletonTabela = ({ linhas = 6 }: { linhas?: number }) => (
  <div className="loading-skeleton-card">
    <div className="loading-skeleton-card-header">
      <SkeletonBar />
      <SkeletonBar />
    </div>
    <div className="loading-skeleton-rows">
      {Array.from({ length: linhas }, (_, indice) => (
        <div className="loading-skeleton-row" key={indice}>
          <SkeletonBar />
          <SkeletonBar />
          <SkeletonBar />
          <SkeletonBar />
        </div>
      ))}
    </div>
  </div>
);

const SkeletonCard = () => (
  <div className="loading-skeleton-card">
    <div className="loading-skeleton-card-header">
      <SkeletonBar />
    </div>
    <div className="loading-skeleton-body">
      <SkeletonBar />
      <SkeletonBar />
      <SkeletonBar />
      <SkeletonBar />
      <SkeletonBar />
    </div>
  </div>
);

/** Skeleton de página; substitui o spinner em todas as abas. */
export const Loading = ({
  variant = 'lista',
  mensagem = 'Carregando...',
}: {
  variant?: LoadingVariant;
  mensagem?: string;
}) => (
  <div className="loading-skeleton" role="status" aria-live="polite" aria-label={mensagem}>
    <SkeletonHeader comAcoes={variant !== 'card'} />

    {variant === 'dashboard' ? (
      <>
        <div className="loading-skeleton-stats">
          {Array.from({ length: 4 }, (_, indice) => (
            <div className="loading-skeleton-stat" key={indice}>
              <SkeletonBar />
              <SkeletonBar />
              <SkeletonBar />
            </div>
          ))}
        </div>
        <div className="loading-skeleton-grid">
          <SkeletonTabela linhas={5} />
          <SkeletonTabela linhas={5} />
        </div>
      </>
    ) : null}

    {variant === 'lista' ? <SkeletonTabela /> : null}

    {variant === 'detalhe' ? (
      <>
        <SkeletonCard />
        <div className="loading-skeleton-grid">
          <SkeletonTabela linhas={4} />
          <SkeletonTabela linhas={4} />
        </div>
      </>
    ) : null}

    {variant === 'card' ? <SkeletonCard /> : null}

    <span className="visually-hidden">{mensagem}</span>
  </div>
);

export const EmptyState = ({ mensagem, acao }: { mensagem: string; acao?: ReactNode }) => (
  <div className="empty-state">
    <p className={`mb-${acao ? '3' : '0'}`}>{mensagem}</p>
    {acao}
  </div>
);

export const AlertBox = ({
  mensagem,
  variant = 'danger',
}: {
  mensagem: string;
  variant?: Variant;
}) => (
  <div className={`alert alert-${variant} mb-0`} role="alert">
    {mensagem}
  </div>
);

export const PageError = ({ titulo, mensagem }: { titulo: string; mensagem: string }) => (
  <>
    <PageHeader titulo={titulo} />
    <AlertBox mensagem={mensagem} />
  </>
);

export interface StatCardOptions {
  label: string;
  valor: string | number;
  detalhe?: string;
  variant?: Variant;
  href?: string;
}

export const StatCard = ({ label, valor, detalhe, variant, href }: StatCardOptions) => {
  const conteudo = (
    <>
      <span className="stat-label">{label}</span>
      <strong className={`stat-value${variant ? ` text-${variant}` : ''}`}>{valor}</strong>
      {detalhe ? <span className="stat-detail">{detalhe}</span> : null}
    </>
  );

  return href ? (
    <Link className="stat-card stat-card-link" to={href}>
      {conteudo}
    </Link>
  ) : (
    <div className="stat-card">{conteudo}</div>
  );
};

export interface TableOptions {
  colunas: ReactNode[];
  linhas: ReactNode[];
  vazio: string;
  /** Layout alinhado ao design system de listagens. */
  estilo?: 'padrao' | 'design';
  rodape?: ReactNode;
}

export const Table = ({ colunas, linhas, vazio, estilo = 'padrao', rodape }: TableOptions) => {
  if (estilo === 'design') {
    if (linhas.length === 0) {
      return (
        <div className="lista-tabela">
          <EmptyState mensagem={vazio} />
        </div>
      );
    }

    return (
      <div className="lista-tabela">
        <div className="lista-tabela-scroll">
          <table className="lista-tabela-table">
            <thead>
              <tr>
                {colunas.map((coluna, indice) => (
                  <th key={indice}>{coluna}</th>
                ))}
              </tr>
            </thead>
            <tbody>{linhas}</tbody>
          </table>
        </div>
        {rodape}
      </div>
    );
  }

  if (linhas.length === 0) {
    return <EmptyState mensagem={vazio} />;
  }

  return (
    <div className="table-responsive">
      <table className="table table-hover align-middle mb-0">
        <thead>
          <tr>
            {colunas.map((coluna, indice) => (
              <th key={indice}>{coluna}</th>
            ))}
          </tr>
        </thead>
        <tbody>{linhas}</tbody>
      </table>
      {rodape}
    </div>
  );
};

export const Paginacao = ({
  pagina,
  totalPaginas,
  totalItens,
  inicio,
  fim,
  onChange,
}: {
  pagina: number;
  totalPaginas: number;
  totalItens: number;
  inicio: number;
  fim: number;
  onChange: (pagina: number) => void;
}) => {
  if (totalItens === 0) return null;

  const maxBotoes = Math.min(3, totalPaginas);
  let inicioPaginas = Math.max(1, pagina - 1);
  let fimPaginas = inicioPaginas + maxBotoes - 1;
  if (fimPaginas > totalPaginas) {
    fimPaginas = totalPaginas;
    inicioPaginas = Math.max(1, fimPaginas - maxBotoes + 1);
  }
  const paginas: number[] = [];
  for (let numero = inicioPaginas; numero <= fimPaginas; numero += 1) {
    paginas.push(numero);
  }

  return (
    <div className="lista-paginacao">
      <p className="lista-paginacao-resumo">
        Mostrando {inicio}–{fim} de {totalItens}
      </p>
      <div className="lista-paginacao-controles">
        <button
          type="button"
          className="lista-paginacao-btn"
          aria-label="Página anterior"
          disabled={pagina <= 1}
          onClick={() => onChange(pagina - 1)}
        >
          <img src={iconCaretLeft} alt="" width={16} height={16} />
        </button>
        {paginas.map((numero) => (
          <button
            key={numero}
            type="button"
            className={`lista-paginacao-btn lista-paginacao-num${numero === pagina ? ' is-active' : ''}`}
            aria-label={`Página ${numero}`}
            aria-current={numero === pagina ? 'page' : undefined}
            onClick={() => onChange(numero)}
          >
            {numero}
          </button>
        ))}
        <button
          type="button"
          className="lista-paginacao-btn"
          aria-label="Próxima página"
          disabled={pagina >= totalPaginas}
          onClick={() => onChange(pagina + 1)}
        >
          <img src={iconCaretRight} alt="" width={16} height={16} />
        </button>
      </div>
    </div>
  );
};

export const Card = ({
  children,
  classe = '',
}: {
  children: ReactNode;
  classe?: string;
}) => (
  <div className={`card app-card ${classe}`.trim()}>
    <div className="card-body">{children}</div>
  </div>
);

export const CardTabela = ({
  titulo,
  children,
  acoes,
}: {
  titulo?: string;
  children: ReactNode;
  acoes?: ReactNode;
}) => (
  <div className="card app-card">
    {titulo || acoes ? (
      <div className="card-header d-flex justify-content-between align-items-center">
        {titulo ? <h2 className="card-section-title">{titulo}</h2> : <span />}
        {acoes}
      </div>
    ) : null}
    <div className="card-body p-0">{children}</div>
  </div>
);

export type MenuAcaoVariante = 'padrao' | 'sucesso' | 'perigo';

export interface MenuAcaoItem {
  label: string;
  icone: string;
  onClick: () => void;
  variante?: MenuAcaoVariante;
}

/** Menu de três pontinhos (estilo Figma) para ações de linha. */
export const MenuAcoes = ({
  itens,
  rotulo = 'Mais ações',
}: {
  itens: MenuAcaoItem[];
  rotulo?: string;
}) => {
  const [aberto, setAberto] = useState(false);
  const [posicao, setPosicao] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const painelRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useLayoutEffect(() => {
    if (!aberto || !triggerRef.current) return;

    const atualizar = (): void => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const larguraMenu = 240;
      const alturaMenu = painelRef.current?.offsetHeight ?? itens.length * 48 + 16;
      const left = Math.min(
        Math.max(8, rect.right - larguraMenu),
        window.innerWidth - larguraMenu - 8,
      );
      const abaixo = rect.bottom + 4;
      const top =
        abaixo + alturaMenu > window.innerHeight - 8
          ? Math.max(8, rect.top - alturaMenu - 4)
          : abaixo;
      setPosicao({ top, left });
    };

    atualizar();
    window.addEventListener('scroll', atualizar, true);
    window.addEventListener('resize', atualizar);
    return () => {
      window.removeEventListener('scroll', atualizar, true);
      window.removeEventListener('resize', atualizar);
    };
  }, [aberto, itens.length]);

  useEffect(() => {
    if (!aberto) return;

    const fecharFora = (event: MouseEvent): void => {
      const alvo = event.target as Node;
      if (triggerRef.current?.contains(alvo) || painelRef.current?.contains(alvo)) return;
      setAberto(false);
    };
    const fecharEsc = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setAberto(false);
    };

    document.addEventListener('mousedown', fecharFora);
    document.addEventListener('keydown', fecharEsc);
    return () => {
      document.removeEventListener('mousedown', fecharFora);
      document.removeEventListener('keydown', fecharEsc);
    };
  }, [aberto]);

  return (
    <div className="menu-acoes">
      <button
        ref={triggerRef}
        type="button"
        className="menu-acoes-trigger"
        aria-label={rotulo}
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={aberto ? menuId : undefined}
        onClick={() => setAberto((valor) => !valor)}
      >
        <img src={iconDots} alt="" width={24} height={24} />
      </button>
      {aberto
        ? createPortal(
            <div
              ref={painelRef}
              id={menuId}
              className="menu-acoes-painel"
              role="menu"
              style={{ top: posicao.top, left: posicao.left }}
            >
              {itens.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  className={`menu-acoes-item menu-acoes-item-${item.variante ?? 'padrao'}`}
                  onClick={() => {
                    setAberto(false);
                    item.onClick();
                  }}
                >
                  <span className="menu-acoes-icone" aria-hidden="true">
                    <img src={item.icone} alt="" width={20} height={20} />
                  </span>
                  {item.label}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
};

export interface FiltroSelectOpcao<T extends string> {
  valor: T;
  label: string;
}

/** Select de filtro em pílula (estilo Figma Selects / Status). */
export const FiltroSelect = <T extends string>({
  valor,
  opcoes,
  onChange,
  ariaLabel,
}: {
  valor: T;
  opcoes: FiltroSelectOpcao<T>[];
  onChange: (valor: T) => void;
  ariaLabel: string;
}) => {
  const [aberto, setAberto] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listaId = useId();
  const selecionada = opcoes.find((opcao) => opcao.valor === valor)?.label ?? valor;

  useEffect(() => {
    if (!aberto) return;

    const fecharFora = (event: MouseEvent): void => {
      if (rootRef.current?.contains(event.target as Node)) return;
      setAberto(false);
    };
    const fecharEsc = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setAberto(false);
    };

    document.addEventListener('mousedown', fecharFora);
    document.addEventListener('keydown', fecharEsc);
    return () => {
      document.removeEventListener('mousedown', fecharFora);
      document.removeEventListener('keydown', fecharEsc);
    };
  }, [aberto]);

  return (
    <div ref={rootRef} className={`filtro-select${aberto ? ' is-open' : ''}`}>
      <button
        type="button"
        className="filtro-select-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-controls={listaId}
        onClick={() => setAberto((atual) => !atual)}
      >
        <span className="filtro-select-valor">{selecionada}</span>
        <img
          src={aberto ? iconCaretUp : iconCaretDown}
          alt=""
          width={24}
          height={24}
          className="filtro-select-caret"
        />
      </button>
      {aberto ? (
        <div id={listaId} className="filtro-select-lista" role="listbox" aria-label={ariaLabel}>
          {opcoes.map((opcao) => (
            <button
              key={opcao.valor}
              type="button"
              role="option"
              aria-selected={opcao.valor === valor}
              className={`filtro-select-opcao${opcao.valor === valor ? ' is-selected' : ''}`}
              onClick={() => {
                onChange(opcao.valor);
                setAberto(false);
              }}
            >
              {opcao.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
};

/** Lista de pares rótulo/valor; o valor pode conter badges. */
export const DefinitionList = ({ itens }: { itens: { termo: string; valor: ReactNode }[] }) => (
  <dl className="definition-list">
    {itens.map(({ termo, valor }) => (
      <div key={termo}>
        <dt>{termo}</dt>
        <dd>{valor}</dd>
      </div>
    ))}
  </dl>
);
