import type {
  CreateUsuarioData,
  PersistUpdateUsuarioData,
  Usuario,
} from '../../domain/entities/Usuario.js';

export interface IUsuarioRepository {
  findById(id: string): Promise<Usuario | null>;
  findByEmail(email: string): Promise<Usuario | null>;
  findByEmpresa(empresaId: string): Promise<Usuario[]>;
  countByEmpresa(empresaId: string): Promise<number>;
  create(data: CreateUsuarioData): Promise<Usuario>;
  update(id: string, data: PersistUpdateUsuarioData): Promise<Usuario | null>;
  delete(id: string): Promise<void>;
}
