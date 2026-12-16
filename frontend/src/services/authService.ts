import { authApi } from '../api/authApi';
import { empresaApi } from '../api/empresaApi';
import { clearSessao, getUsuario, setSessao, setUsuario } from '../state/session';
import type { CreateEmpresaData } from '../types/empresa';
import type { AuthResult, LoginData, Papel, UpdateUsuarioData, Usuario } from '../types/usuario';
import { onlyDigits } from './format';

export interface NovaContaData {
  empresa: CreateEmpresaData;
  admin: { nome: string; email: string; senha: string };
}

export const authService = {
  /** H2.2 — autentica e guarda o token da sessão. */
  async login(input: LoginData): Promise<AuthResult> {
    const resultado = await authApi.login({
      email: input.email.trim().toLowerCase(),
      senha: input.senha,
    });
    setSessao(resultado);
    return resultado;
  },

  /**
   * Primeiro acesso: cadastra a empresa (H1.1) e, em seguida, seu primeiro ADMIN
   * pela rota pública de bootstrap (H2.1). Não inicia sessão — o usuário entra pelo login.
   */
  async criarConta(input: NovaContaData): Promise<void> {
    const empresa = await empresaApi.create({
      ...input.empresa,
      cnpj: onlyDigits(input.empresa.cnpj),
      razaoSocial: input.empresa.razaoSocial.trim(),
      nomeFantasia: input.empresa.nomeFantasia.trim(),
      cnae: onlyDigits(input.empresa.cnae),
      grauRisco: Number(input.empresa.grauRisco),
    });

    await authApi.bootstrap({
      empresaId: empresa.id,
      nome: input.admin.nome.trim(),
      email: input.admin.email.trim().toLowerCase(),
      senha: input.admin.senha,
      papel: 'ADMIN',
    });
  },

  /**
   * H2.1 — ADMIN registra um usuário do próprio tenant.
   * O `empresaId` enviado é ignorado pelo backend, que usa sempre o tenant de quem registra.
   */
  async registrarUsuario(input: {
    empresaId: string;
    nome: string;
    email: string;
    senha: string;
    papel: Papel;
  }): Promise<Usuario> {
    const { usuario } = await authApi.register({
      empresaId: input.empresaId,
      nome: input.nome.trim(),
      email: input.email.trim().toLowerCase(),
      senha: input.senha,
      papel: input.papel,
    });
    return usuario;
  },

  /** Lista os usuários do tenant (ADMIN). */
  async listarUsuarios(): Promise<Usuario[]> {
    return authApi.listarUsuarios();
  },

  async atualizarUsuario(id: string, input: UpdateUsuarioData): Promise<Usuario> {
    const atualizado = await authApi.atualizarUsuario(id, {
      ...(input.nome !== undefined ? { nome: input.nome.trim() } : {}),
      ...(input.email !== undefined ? { email: input.email.trim().toLowerCase() } : {}),
      ...(input.senha ? { senha: input.senha } : {}),
      ...(input.papel !== undefined ? { papel: input.papel } : {}),
    });

    const logado = getUsuario();
    if (logado?.id === atualizado.id) {
      setUsuario(atualizado);
    }

    return atualizado;
  },

  async removerUsuario(id: string): Promise<void> {
    await authApi.removerUsuario(id);
  },

  /** Revalida o token contra a API e atualiza os dados do usuário em cache. */
  async revalidar(): Promise<Usuario> {
    const usuario = await authApi.me();
    setUsuario(usuario);
    return usuario;
  },

  logout(): void {
    clearSessao();
  },
};
