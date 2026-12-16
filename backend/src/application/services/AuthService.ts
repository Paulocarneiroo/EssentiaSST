import type {
  AuthResult,
  LoginData,
  Papel,
  PersistUpdateUsuarioData,
  PublicUsuario,
  RegisterData,
  UpdateUsuarioData,
  Usuario,
} from '../../domain/entities/Usuario.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../domain/errors/AppError.js';
import {
  validateLogin,
  validateRegister,
  validateUpdateUsuario,
} from '../../domain/validators/authValidator.js';
import type { IEmpresaRepository } from '../ports/IEmpresaRepository.js';
import type { IPasswordHasher } from '../ports/IPasswordHasher.js';
import type { ITokenService } from '../ports/ITokenService.js';
import type { IUsuarioRepository } from '../ports/IUsuarioRepository.js';

const toPublic = (usuario: Usuario): PublicUsuario => ({
  id: usuario.id,
  empresaId: usuario.empresaId,
  nome: usuario.nome,
  email: usuario.email,
  papel: usuario.papel,
  createdAt: usuario.createdAt,
  updatedAt: usuario.updatedAt,
});

export class AuthService {
  constructor(
    private readonly usuarioRepository: IUsuarioRepository,
    private readonly empresaRepository: IEmpresaRepository,
    private readonly hasher: IPasswordHasher,
    private readonly tokenService: ITokenService,
  ) {}

  /**
   * Registro feito por um ADMIN autenticado: o usuário nasce sempre no tenant
   * de quem registra, independentemente do `empresaId` enviado no corpo.
   */
  async register(raw: RegisterData, tenantId: string): Promise<AuthResult> {
    const data = validateRegister({ ...raw, empresaId: tenantId });
    return this.createUsuario(data);
  }

  /**
   * Bootstrap público: cria o primeiro ADMIN de uma empresa recém-cadastrada.
   * Só é permitido enquanto a empresa não tem nenhum usuário — a partir daí,
   * novos usuários passam obrigatoriamente por `register` (ADMIN autenticado).
   */
  async bootstrap(raw: RegisterData): Promise<AuthResult> {
    const data = validateRegister({ ...raw, papel: 'ADMIN' });

    const usuariosExistentes = await this.usuarioRepository.countByEmpresa(data.empresaId);
    if (usuariosExistentes > 0) {
      throw new ConflictError(
        'Esta empresa já possui usuários. Peça a um administrador para registrar o seu acesso.',
      );
    }

    return this.createUsuario(data);
  }

  private async createUsuario(data: Required<Omit<RegisterData, 'papel'>> & { papel: Papel }): Promise<AuthResult> {
    const empresa = await this.empresaRepository.findById(data.empresaId);
    if (!empresa) {
      throw new NotFoundError(`Empresa com id "${data.empresaId}" não encontrada.`);
    }

    const existing = await this.usuarioRepository.findByEmail(data.email);
    if (existing) {
      throw new ConflictError(`Já existe um usuário com o e-mail ${data.email}.`);
    }

    const senhaHash = await this.hasher.hash(data.senha);
    const usuario = await this.usuarioRepository.create({
      empresaId: data.empresaId,
      nome: data.nome,
      email: data.email,
      senhaHash,
      papel: data.papel,
    });

    return this.buildResult(usuario);
  }

  async login(raw: LoginData): Promise<AuthResult> {
    const data = validateLogin(raw);

    const usuario = await this.usuarioRepository.findByEmail(data.email);
    // Mensagem genérica para não revelar se o e-mail existe.
    const credenciaisInvalidas = new UnauthorizedError('E-mail ou senha inválidos.');
    if (!usuario) {
      throw credenciaisInvalidas;
    }

    const senhaConfere = await this.hasher.compare(data.senha, usuario.senhaHash);
    if (!senhaConfere) {
      throw credenciaisInvalidas;
    }

    return this.buildResult(usuario);
  }

  async getById(id: string): Promise<PublicUsuario> {
    const usuario = await this.usuarioRepository.findById(id);
    if (!usuario) {
      throw new NotFoundError('Usuário não encontrado.');
    }
    return toPublic(usuario);
  }

  /** Lista os usuários do tenant autenticado (sem hash de senha). */
  async list(tenantId: string): Promise<PublicUsuario[]> {
    const usuarios = await this.usuarioRepository.findByEmpresa(tenantId);
    return usuarios.map(toPublic);
  }

  async update(
    id: string,
    raw: UpdateUsuarioData,
    tenantId: string,
  ): Promise<PublicUsuario> {
    const data = validateUpdateUsuario(raw);
    if (Object.keys(data).length === 0) {
      throw new ValidationError('Informe ao menos um campo para atualização.');
    }

    const atual = await this.getUsuarioDoTenant(id, tenantId);

    if (data.email && data.email !== atual.email) {
      const existente = await this.usuarioRepository.findByEmail(data.email);
      if (existente && existente.id !== id) {
        throw new ConflictError(`Já existe um usuário com o e-mail ${data.email}.`);
      }
    }

    if (data.papel === 'OPERADOR' && atual.papel === 'ADMIN') {
      await this.garantirOutroAdmin(tenantId, id);
    }

    const persistido: PersistUpdateUsuarioData = {
      ...(data.nome !== undefined ? { nome: data.nome } : {}),
      ...(data.email !== undefined ? { email: data.email } : {}),
      ...(data.papel !== undefined ? { papel: data.papel } : {}),
    };

    if (data.senha) {
      persistido.senhaHash = await this.hasher.hash(data.senha);
    }

    const atualizado = await this.usuarioRepository.update(id, persistido);
    if (!atualizado) {
      throw new NotFoundError('Usuário não encontrado.');
    }
    return toPublic(atualizado);
  }

  async remove(id: string, tenantId: string, actorId: string): Promise<void> {
    if (id === actorId) {
      throw new ForbiddenError('Você não pode remover o próprio acesso.');
    }

    const atual = await this.getUsuarioDoTenant(id, tenantId);
    if (atual.papel === 'ADMIN') {
      await this.garantirOutroAdmin(tenantId, id);
    }

    await this.usuarioRepository.delete(id);
  }

  private async getUsuarioDoTenant(id: string, tenantId: string): Promise<Usuario> {
    const usuario = await this.usuarioRepository.findById(id);
    if (!usuario || usuario.empresaId !== tenantId) {
      throw new NotFoundError('Usuário não encontrado.');
    }
    return usuario;
  }

  /** Impede deixar a empresa sem nenhum administrador. */
  private async garantirOutroAdmin(tenantId: string, excluindoId: string): Promise<void> {
    const daEmpresa = await this.usuarioRepository.findByEmpresa(tenantId);
    const outrosAdmins = daEmpresa.filter(
      (u) => u.papel === 'ADMIN' && u.id !== excluindoId,
    );
    if (outrosAdmins.length === 0) {
      throw new ConflictError(
        'A empresa precisa ter ao menos um administrador. Promova outro usuário antes.',
      );
    }
  }

  private buildResult(usuario: Usuario): AuthResult {
    const token = this.tokenService.sign({
      sub: usuario.id,
      empresaId: usuario.empresaId,
      papel: usuario.papel,
    });
    return { token, usuario: toPublic(usuario) };
  }
}
