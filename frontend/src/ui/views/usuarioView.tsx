import { authService } from '../../services/authService';
import { formatNomeExibicao } from '../../services/format';
import { LABEL_PAPEL, opcoesDe } from '../../services/labels';
import { getEmpresaId, getUsuario } from '../../state/session';
import { PAPEIS } from '../../types/usuario';
import {
  Badge,
  Card,
  DefinitionList,
  PageHeader,
  StatCard,
  useDocumentTitle,
} from '../components';
import { readString, SelectField, TextField } from '../formFields';
import { openFormModal } from '../modal';
import { showToast } from '../toast';

const CamposUsuario = () => (
  <>
    <TextField name="nome" label="Nome completo" col={12} required />
    <TextField name="email" label="E-mail" type="email" col={6} required />
    <TextField
      name="senha"
      label="Senha provisória"
      type="password"
      col={6}
      required
      minLength={8}
      pattern="(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,}"
      title="Mínimo 8 caracteres, 1 maiúscula e 1 caractere especial"
      help="Mínimo 8 caracteres, 1 maiúscula e 1 caractere especial. A senha é armazenada apenas como hash."
    />
    <SelectField
      name="papel"
      label="Papel"
      col={6}
      required
      options={opcoesDe(PAPEIS, LABEL_PAPEL)}
      value="OPERADOR"
      help="Operador executa as rotinas; administrador também transmite ao eSocial e exclui registros."
    />
  </>
);

const abrirModalUsuario = (): void => {
  openFormModal({
    titulo: 'Registrar usuário',
    subtitulo: 'O novo acesso fica vinculado à sua empresa.',
    estilo: 'design',
    campos: <CamposUsuario />,
    confirmLabel: 'Registrar usuário',
    onConfirm: async (form) => {
      const criado = await authService.registrarUsuario({
        empresaId: getEmpresaId() ?? '',
        nome: readString(form, 'nome'),
        email: readString(form, 'email'),
        senha: readString(form, 'senha'),
        papel: readString(form, 'papel') as 'ADMIN' | 'OPERADOR',
      });
      showToast(`Usuário ${criado.nome} registrado como ${LABEL_PAPEL[criado.papel]}.`);
    },
  });
};

export const UsuarioPage = () => {
  useDocumentTitle('Usuários');
  const usuario = getUsuario();

  const nomeExibicao = formatNomeExibicao(usuario?.nome);
  const labelPapel = usuario ? LABEL_PAPEL[usuario.papel] : '—';
  const ehAdmin = usuario?.papel === 'ADMIN';

  return (
    <>
      <PageHeader
        titulo="Usuários"
        subtitulo={`${nomeExibicao} · ${labelPapel}`}
        acoes={
          <button
            type="button"
            className="form-dialog-btn form-dialog-btn-primary"
            onClick={abrirModalUsuario}
          >
            Registrar usuário
          </button>
        }
      />

      <div className="stat-grid mb-4">
        <StatCard label="Seu papel" valor={labelPapel} detalhe="Conta autenticada" />
        <StatCard
          label="Registro de equipe"
          valor="Liberado"
          detalhe="Novos usuários nesta empresa"
          variant="success"
        />
        <StatCard
          label="Ações privilegiadas"
          valor={ehAdmin ? 'Sim' : 'Não'}
          detalhe="eSocial, exclusões e cadastros"
          variant={ehAdmin ? undefined : 'warning'}
        />
      </div>

      <div className="row g-4">
        <div className="col-lg-7">
          <Card>
            <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
              <h2 className="card-section-title mb-0">Sua identidade</h2>
              {usuario ? (
                <Badge
                  estilo="design"
                  label={labelPapel}
                  variant={ehAdmin ? 'primary' : 'secondary'}
                />
              ) : null}
            </div>
            <DefinitionList
              itens={[
                { termo: 'Nome', valor: usuario?.nome ?? '—' },
                { termo: 'E-mail', valor: usuario?.email ?? '—' },
                {
                  termo: 'Papel',
                  valor: usuario ? (
                    <Badge
                      estilo="design"
                      label={labelPapel}
                      variant={ehAdmin ? 'primary' : 'secondary'}
                    />
                  ) : (
                    '—'
                  ),
                },
              ]}
            />
          </Card>
        </div>

        <div className="col-lg-5">
          <Card>
            <h2 className="card-section-title mb-3">Sobre o acesso</h2>
            <p className="detalhe-motivo">
              O usuário registrado aqui nasce sempre vinculado à sua empresa. Ações restritas ao
              papel de administrador são recusadas pela API quando executadas por um operador.
            </p>
            <p className="detalhe-motivo mb-0">
              Operadores executam as rotinas do dia a dia. Administradores também transmitem ao
              eSocial e podem excluir registros.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
};
