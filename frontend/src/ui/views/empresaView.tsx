import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { empresaService } from '../../services/empresaService';
import { formatCnae, formatCnpj, formatDate, maskCnae, onlyDigits } from '../../services/format';
import { LABEL_GRAU_RISCO } from '../../services/labels';
import { isAdmin } from '../../state/session';
import type { Empresa } from '../../types/empresa';
import {
  Badge,
  Card,
  DefinitionList,
  Loading,
  PageError,
  PageHeader,
  StatCard,
  useDocumentTitle,
} from '../components';
import { readNumber, readString, SelectField, TextField } from '../formFields';
import { openFormModal } from '../modal';
import { showToast } from '../toast';

const OPCOES_GRAU_RISCO = [1, 2, 3, 4].map((grau) => ({
  value: grau,
  label: LABEL_GRAU_RISCO[grau],
}));

const onInputCnae = (event: FormEvent<HTMLInputElement>): void => {
  const input = event.currentTarget;
  const anterior = input.value;
  const caret = input.selectionStart ?? anterior.length;
  const digitosAntes = onlyDigits(anterior.slice(0, caret)).length;
  input.value = maskCnae(anterior);
  let vistos = 0;
  let proxima = input.value.length;
  if (digitosAntes > 0) {
    for (let i = 0; i < input.value.length; i += 1) {
      if (/\d/.test(input.value[i] ?? '')) {
        vistos += 1;
        if (vistos === digitosAntes) {
          proxima = i + 1;
          break;
        }
      }
    }
  } else {
    proxima = 0;
  }
  input.setSelectionRange(proxima, proxima);
};

const CamposEmpresa = ({ empresa }: { empresa: Empresa }) => (
  <>
    <TextField
      name="cnpj"
      label="CNPJ"
      col={6}
      required
      maxlength={18}
      value={formatCnpj(empresa.cnpj)}
    />
    <SelectField
      name="grauRisco"
      label="Grau de risco (NR-04)"
      col={6}
      required
      options={OPCOES_GRAU_RISCO}
      value={empresa.grauRisco}
    />
    <TextField name="razaoSocial" label="Razão social" col={12} required value={empresa.razaoSocial} />
    <TextField name="nomeFantasia" label="Nome fantasia" col={6} required value={empresa.nomeFantasia} />
    <TextField
      name="cnae"
      label="CNAE"
      col={6}
      required
      maxlength={9}
      placeholder="4541-2/06"
      inputMode="numeric"
      autoComplete="off"
      value={maskCnae(empresa.cnae)}
      onInput={onInputCnae}
    />
  </>
);

export const EmpresaPage = () => {
  useDocumentTitle('Empresa');
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async (): Promise<void> => {
    setEmpresa(await empresaService.minhaEmpresa());
  }, []);

  useEffect(() => {
    let ativo = true;
    void recarregar().catch((error: unknown) => {
      if (!ativo) return;
      setErro(error instanceof Error ? error.message : 'Não foi possível carregar esta página.');
    });
    return () => {
      ativo = false;
    };
  }, [recarregar]);

  if (erro) return <PageError titulo="Empresa" mensagem={erro} />;
  if (!empresa) return <Loading variant="detalhe" />;

  const labelGrau = LABEL_GRAU_RISCO[empresa.grauRisco] ?? `Grau ${empresa.grauRisco}`;
  const periodicidadeMeses = empresa.grauRisco >= 3 ? 12 : 24;
  const riscoElevado = empresa.grauRisco >= 3;

  return (
    <>
      <PageHeader
        titulo="Dados da empresa"
        subtitulo={`${empresa.nomeFantasia} · CNPJ ${formatCnpj(empresa.cnpj)}`}
        acoes={
          isAdmin() ? (
            <button
              type="button"
              className="form-dialog-btn form-dialog-btn-primary"
              onClick={() =>
                openFormModal({
                  titulo: 'Editar dados da empresa',
                  subtitulo: `${empresa.nomeFantasia} · CNPJ ${formatCnpj(empresa.cnpj)}`,
                  estilo: 'design',
                  campos: <CamposEmpresa empresa={empresa} />,
                  confirmLabel: 'Salvar alterações',
                  onConfirm: async (form) => {
                    await empresaService.atualizar({
                      cnpj: readString(form, 'cnpj'),
                      razaoSocial: readString(form, 'razaoSocial'),
                      nomeFantasia: readString(form, 'nomeFantasia'),
                      cnae: readString(form, 'cnae'),
                      grauRisco: readNumber(form, 'grauRisco'),
                    });
                    showToast('Dados da empresa atualizados.');
                    await recarregar();
                  },
                })
              }
            >
              Editar dados
            </button>
          ) : null
        }
      />

      <div className="stat-grid mb-4">
        <StatCard
          label="Grau de risco (NR-04)"
          valor={empresa.grauRisco}
          detalhe={labelGrau}
          variant={riscoElevado ? 'warning' : undefined}
        />
        <StatCard
          label="Exame periódico"
          valor={`${periodicidadeMeses} meses`}
          detalhe="Periodicidade da NR-07"
        />
        <StatCard label="Cadastrada em" valor={formatDate(empresa.createdAt)} />
      </div>

      <div className="row g-4">
        <div className="col-lg-7">
          <Card>
            <h2 className="card-section-title mb-3">Identificação</h2>
            <DefinitionList
              itens={[
                { termo: 'Razão social', valor: empresa.razaoSocial },
                { termo: 'Nome fantasia', valor: empresa.nomeFantasia },
                { termo: 'CNPJ', valor: formatCnpj(empresa.cnpj) },
                { termo: 'CNAE', valor: formatCnae(empresa.cnae) },
                {
                  termo: 'Grau de risco (NR-04)',
                  valor: (
                    <Badge
                      estilo="design"
                      label={labelGrau}
                      variant={riscoElevado ? 'warning' : 'secondary'}
                    />
                  ),
                },
                { termo: 'Atualizada em', valor: formatDate(empresa.updatedAt) },
              ]}
            />
          </Card>
        </div>

        <div className="col-lg-5">
          <Card>
            <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
              <h2 className="card-section-title mb-0">O que o grau de risco define</h2>
              <Badge
                estilo="design"
                label={labelGrau}
                variant={riscoElevado ? 'warning' : 'secondary'}
              />
            </div>
            <p className="detalhe-motivo">
              O grau de risco da NR-04 determina a periodicidade do exame periódico na avaliação de
              aptidão: 24 meses nos graus 1 e 2, e 12 meses nos graus 3 e 4 — reduzida a 12 meses
              também para menores de 18, maiores de 45 anos e trabalhadores com restrição.
            </p>
            <p className="detalhe-motivo mb-0">
              Os dados desta conta são visíveis apenas a usuários desta empresa. Recursos de outros
              clientes da plataforma não são acessíveis nem retornados nas listagens.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
};
