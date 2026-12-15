import { Link, useLocation, useNavigate } from 'react-router-dom';
import logoEssentia from '../assets/logo-essentia-sst.png';
import iconBuildings from '../assets/icons/nav/nav-buildings.svg';
import iconChart from '../assets/icons/nav/nav-chart.svg';
import iconClipboard from '../assets/icons/nav/nav-clipboard.svg';
import iconFirstAid from '../assets/icons/nav/nav-first-aid.svg';
import iconHomeFilled from '../assets/icons/nav/nav-home-filled.svg';
import iconHomeOutline from '../assets/icons/nav/nav-home-outline.svg';
import iconLogout from '../assets/icons/nav/nav-logout.svg';
import iconTransfer from '../assets/icons/nav/nav-transfer.svg';
import iconIdCard from '../assets/icons/nav/nav-id-card.svg';
import iconUsers from '../assets/icons/nav/nav-users.svg';
import iconWarning from '../assets/icons/nav/nav-warning.svg';
import { formatNomeExibicao } from '../services/format';
import { authService } from '../services/authService';
import { LABEL_PAPEL } from '../services/labels';
import { useSession } from '../state/useSession';
import { openConfirm } from './modal';

interface ItemNav {
  caminho: string;
  label: string;
  icone: string;
  iconeAtivo?: string;
  somenteAdmin?: boolean;
}

interface SecaoNav {
  titulo: string;
  itens: ItemNav[];
}

const SECOES: SecaoNav[] = [
  {
    titulo: 'PRINCIPAL',
    itens: [
      {
        caminho: '/',
        label: 'Início',
        icone: iconHomeOutline,
        iconeAtivo: iconHomeFilled,
      },
    ],
  },
  {
    titulo: 'GESTÃO',
    itens: [
      { caminho: '/colaboradores', label: 'Colaboradores', icone: iconUsers },
      { caminho: '/asos', label: 'ASOs', icone: iconClipboard },
      { caminho: '/riscos', label: 'Riscos (PGR)', icone: iconWarning },
      { caminho: '/acidentes', label: 'Acidentes (CAT)', icone: iconFirstAid },
      { caminho: '/esocial', label: 'eSocial', icone: iconTransfer },
      { caminho: '/pgr', label: 'Relatório PGR', icone: iconChart },
    ],
  },
  {
    titulo: 'SISTEMA',
    itens: [
      { caminho: '/empresa', label: 'Dados da empresa', icone: iconBuildings },
      { caminho: '/usuarios', label: 'Usuários', icone: iconIdCard, somenteAdmin: true },
    ],
  },
];

const TITULOS_ROTA: { caminho: string; titulo: string }[] = [
  { caminho: '/', titulo: 'Início' },
  { caminho: '/colaboradores', titulo: 'Colaboradores' },
  { caminho: '/asos', titulo: 'ASOs' },
  { caminho: '/riscos', titulo: 'Riscos (PGR)' },
  { caminho: '/acidentes', titulo: 'Acidentes (CAT)' },
  { caminho: '/esocial', titulo: 'eSocial' },
  { caminho: '/pgr/inventario', titulo: 'Inventário PGR' },
  { caminho: '/pgr', titulo: 'Relatório PGR' },
  { caminho: '/empresa', titulo: 'Dados da empresa' },
  { caminho: '/usuarios', titulo: 'Usuários' },
];

const ativo = (caminho: string, atual: string): boolean =>
  caminho === '/' ? atual === '/' : atual.startsWith(caminho);

const tituloDaRota = (pathname: string): string => {
  const exact = TITULOS_ROTA.find((item) => item.caminho === pathname);
  if (exact) return exact.titulo;
  const prefix = TITULOS_ROTA.find(
    (item) => item.caminho !== '/' && pathname.startsWith(item.caminho),
  );
  return prefix?.titulo ?? 'EssentiaSST';
};

export const AppSidebar = () => {
  const { sessao, isAdmin } = useSession();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const usuario = sessao?.usuario;

  const handleLogout = () => {
    void (async () => {
      const confirmado = await openConfirm({
        titulo: 'Sair do sistema?',
        mensagem:
          'Ao sair, a sessão atual será encerrada e você precisará entrar novamente para acessar o EssentiaSST.',
        confirmLabel: 'Sim, sair',
        cancelLabel: 'Cancelar',
        variant: 'danger',
        estilo: 'design',
      });
      if (!confirmado) return;
      authService.logout();
      void navigate('/login');
    })();
  };

  if (!usuario) return null;

  return (
    <aside className="app-sidebar" aria-label="Navegação principal">
      <div className="app-sidebar-top">
        <div className="app-sidebar-brand">
          <Link to="/" className="app-sidebar-logo-link" aria-label="EssentiaSST — Início">
            <img
              className="app-sidebar-logo"
              src={logoEssentia}
              alt="EssentiaSST"
              width={112}
              height={112}
            />
          </Link>
        </div>

        <nav className="app-sidebar-nav">
          {SECOES.map((secao) => {
            const itens = secao.itens.filter((item) => !item.somenteAdmin || isAdmin);
            if (itens.length === 0) return null;
            return (
              <div className="app-sidebar-section" key={secao.titulo}>
                <p className="app-sidebar-section-title">{secao.titulo}</p>
                {itens.map((item) => {
                  const estaAtivo = ativo(item.caminho, pathname);
                  return (
                    <Link
                      key={item.caminho}
                      to={item.caminho}
                      className={`app-sidebar-link${estaAtivo ? ' is-active' : ''}`}
                      aria-current={estaAtivo ? 'page' : undefined}
                    >
                      <span className="app-sidebar-link-icon" aria-hidden="true">
                        <img
                          src={estaAtivo && item.iconeAtivo ? item.iconeAtivo : item.icone}
                          alt=""
                          width={24}
                          height={24}
                        />
                      </span>
                      <span className="app-sidebar-link-label">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>
      </div>

      <div className="app-sidebar-footer">
        <button type="button" className="app-sidebar-logout" onClick={handleLogout}>
          <span className="app-sidebar-link-icon" aria-hidden="true">
            <img src={iconLogout} alt="" width={24} height={24} />
          </span>
          <span>Sair do sistema</span>
        </button>
      </div>
    </aside>
  );
};

export const AppTopbar = () => {
  const { sessao } = useSession();
  const { pathname } = useLocation();
  const usuario = sessao?.usuario;

  if (!usuario) return null;

  return (
    <header className="app-topbar">
      <div className="app-topbar-content">
        <h1 className="app-topbar-title">{tituloDaRota(pathname)}</h1>
        <div className="app-topbar-user">
          <span className="avatar" aria-hidden="true">
            {usuario.nome.trim().charAt(0).toUpperCase()}
          </span>
          <div className="app-topbar-user-meta">
            <span className="app-topbar-user-name">{formatNomeExibicao(usuario.nome)}</span>
            <span className="app-topbar-user-role">{LABEL_PAPEL[usuario.papel]}</span>
          </div>
        </div>
      </div>
    </header>
  );
};

/** @deprecated Use AppSidebar — mantido para imports legados. */
export const AppNavbar = AppSidebar;
