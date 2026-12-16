import { useCallback, useEffect, useState } from 'react';
import iconPencil from '../../assets/icons/menu-pencil.svg';
import iconTrash from '../../assets/icons/menu-trash.svg';
import iconSearch from '../../assets/icons/search-magnifier.svg';
import { authService } from '../../services/authService';
import { formatDateTime, formatNomeExibicao } from '../../services/format';
import { LABEL_PAPEL, opcoesDe } from '../../services/labels';
import { getEmpresaId, getUsuario } from '../../state/session';
import { PAPEIS, type Usuario } from '../../types/usuario';
import {
  Badge,
  FiltroSelect,
  Loading,
  MenuAcoes,
  PageError,
  PageHeader,
  Paginacao,
  StatCard,
  Table,
  useDocumentTitle,
} from '../components';
import { readString, SelectField, TextField } from '../formFields';
import { openConfirm, openFormModal } from '../modal';
import { showToast } from '../toast';

const ITENS_POR_PAGINA = 8;

const OPCOES_FILTRO = [
  { valor: 'todos', label: 'Todos' },
  { valor: 'ADMIN', label: LABEL_PAPEL.ADMIN },
  { valor: 'OPERADOR', label: LABEL_PAPEL.OPERADOR },
] as const;

type FiltroPapel = (typeof OPCOES_FILTRO)[number]['valor'];

const CamposUsuario = ({ usuario }: { usuario?: Usuario }) => (
  <>
    <TextField name="nome" label="Nome completo" col={12} required value={usuario?.nome} />
    <TextField
      name="email"
      label="E-mail"
      type="email"
      col={6}
      required
      value={usuario?.email}
    />
    <TextField
      name="senha"
      label={usuario ? 'Nova senha' : 'Senha provisória'}
      type="password"
      col={6}
      required={!usuario}
      minLength={8}
      pattern="(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,}"
      title="Mínimo 8 caracteres, 1 maiúscula e 1 caractere especial"
      help={
        usuario
          ? 'Deixe em branco para manter a senha atual. Se informar, use mínimo 8 caracteres, 1 maiúscula e 1 caractere especial.'
          : 'Mínimo 8 caracteres, 1 maiúscula e 1 caractere especial. A senha é armazenada apenas como hash.'
      }
    />
    <SelectField
      name="papel"
      label="Papel"
      col={6}
      required
      options={opcoesDe(PAPEIS, LABEL_PAPEL)}
      value={usuario?.papel ?? 'OPERADOR'}
      help="Operador executa as rotinas; administrador também transmite ao eSocial e exclui registros."
    />
  </>
);

const abrirModalUsuario = (
  usuario: Usuario | undefined,
  aoConcluir: () => Promise<void> | void,
): void => {
  openFormModal({
    titulo: usuario ? 'Editar usuário' : 'Registrar usuário',
    subtitulo: usuario
      ? `${usuario.email} · ${LABEL_PAPEL[usuario.papel]}`
      : 'O novo acesso fica vinculado à sua empresa.',
    estilo: 'design',
    campos: <CamposUsuario usuario={usuario} />,
    confirmLabel: usuario ? 'Salvar alterações' : 'Registrar usuário',
    onConfirm: async (form) => {
      const nome = readString(form, 'nome');
      const email = readString(form, 'email');
      const senha = readString(form, 'senha');
      const papel = readString(form, 'papel') as 'ADMIN' | 'OPERADOR';

      if (usuario) {
        await authService.atualizarUsuario(usuario.id, {
          nome,
          email,
          papel,
          ...(senha ? { senha } : {}),
        });
        showToast(`Usuário ${nome} atualizado.`);
      } else {
        const criado = await authService.registrarUsuario({
          empresaId: getEmpresaId() ?? '',
          nome,
          email,
          senha,
          papel,
        });
        showToast(`Usuário ${criado.nome} registrado como ${LABEL_PAPEL[criado.papel]}.`);
      }
      await aoConcluir();
    },
  });
};

export const UsuarioPage = () => {
  useDocumentTitle('Usuários');
  const usuarioLogado = getUsuario();

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [filtro, setFiltro] = useState<FiltroPapel>('todos');
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async (): Promise<void> => {
    const lista = await authService.listarUsuarios();
    setUsuarios(lista);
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

  if (erro) return <PageError titulo="Usuários" mensagem={erro} />;
  if (carregando) return <Loading variant="lista" />;

  const visiveis = usuarios
    .filter((usuario) => (filtro === 'todos' ? true : usuario.papel === filtro))
    .filter((usuario) => {
      const termo = busca.trim().toLowerCase();
      if (!termo) return true;
      return (
        usuario.nome.toLowerCase().includes(termo) || usuario.email.toLowerCase().includes(termo)
      );
    });

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / ITENS_POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const inicioIndice = (paginaAtual - 1) * ITENS_POR_PAGINA;
  const paginaItens = visiveis.slice(inicioIndice, inicioIndice + ITENS_POR_PAGINA);
  const inicioExibicao = visiveis.length === 0 ? 0 : inicioIndice + 1;
  const fimExibicao = Math.min(inicioIndice + ITENS_POR_PAGINA, visiveis.length);

  const totalAdmins = usuarios.filter((usuario) => usuario.papel === 'ADMIN').length;
  const totalOperadores = usuarios.filter((usuario) => usuario.papel === 'OPERADOR').length;

  const remover = async (usuario: Usuario): Promise<void> => {
    const confirmado = await openConfirm({
      titulo: 'Remover usuário',
      subtitulo: usuario.nome,
      mensagem:
        'O acesso será revogado imediatamente. Esta ação não remove o histórico operacional da empresa.',
      confirmLabel: 'Remover acesso',
      cancelLabel: 'Cancelar',
      variant: 'danger',
      estilo: 'design',
    });
    if (!confirmado) return;
    await authService.removerUsuario(usuario.id);
    showToast('Usuário removido.');
    await recarregar();
  };

  return (
    <>
      <PageHeader
        titulo="Usuários"
        subtitulo="Acessos da sua empresa — quem registra e quem opera as rotinas."
        acoes={
          <button
            type="button"
            className="form-dialog-btn form-dialog-btn-primary"
            onClick={() => abrirModalUsuario(undefined, recarregar)}
          >
            Registrar usuário
          </button>
        }
      />

      <div className="stat-grid mb-4">
        <StatCard label="Total" valor={usuarios.length} detalhe="Usuários nesta empresa" />
        <StatCard
          label="Administradores"
          valor={totalAdmins}
          detalhe="eSocial, exclusões e cadastros"
        />
        <StatCard
          label="Operadores"
          valor={totalOperadores}
          detalhe="Rotinas do dia a dia"
          variant="success"
        />
      </div>

      <div className="lista-filtros mb-3">
        <div className="lista-filtros-busca">
          <label className="busca-campo">
            <span className="busca-campo-icone" aria-hidden="true">
              <img src={iconSearch} alt="" width={24} height={24} />
            </span>
            <input
              type="search"
              className="busca-campo-input"
              placeholder="Buscar por nome ou e-mail"
              aria-label="Buscar usuário"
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
            ariaLabel="Filtrar por papel"
          />
        </div>
      </div>

      <Table
        estilo="design"
        colunas={['Usuário', 'E-mail', 'Papel', 'Registrado em', 'Ações']}
        linhas={paginaItens.map((usuario) => {
          const ehAdmin = usuario.papel === 'ADMIN';
          const ehVoce = usuario.id === usuarioLogado?.id;
          return (
            <tr key={usuario.id}>
              <td>
                <div className="lista-tabela-principal">
                  <span className="lista-tabela-titulo">{formatNomeExibicao(usuario.nome)}</span>
                  {ehVoce ? <span className="lista-tabela-subtitulo">Você</span> : null}
                </div>
              </td>
              <td>
                <span className="lista-tabela-texto">{usuario.email}</span>
              </td>
              <td>
                <Badge
                  estilo="design"
                  label={LABEL_PAPEL[usuario.papel]}
                  variant={ehAdmin ? 'primary' : 'secondary'}
                />
              </td>
              <td>
                <span className="lista-tabela-texto">{formatDateTime(usuario.createdAt)}</span>
              </td>
              <td>
                <MenuAcoes
                  rotulo={`Ações de ${usuario.nome}`}
                  itens={[
                    {
                      label: 'Editar',
                      icone: iconPencil,
                      onClick: () => abrirModalUsuario(usuario, recarregar),
                    },
                    ...(!ehVoce
                      ? [
                          {
                            label: 'Remover',
                            icone: iconTrash,
                            variante: 'perigo' as const,
                            onClick: () => void remover(usuario),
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
          usuarios.length === 0
            ? 'Nenhum usuário registrado. Comece registrando o primeiro acesso da equipe.'
            : 'Nenhum usuário corresponde ao filtro aplicado.'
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
