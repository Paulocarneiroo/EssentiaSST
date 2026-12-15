import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { relatorioApi } from '../../api/relatorioApi';
import { formatCnpj, formatDateTime } from '../../services/format';
import { LABEL_CLASSIFICACAO, LABEL_TIPO_RISCO, VARIANT_CLASSIFICACAO } from '../../services/labels';
import type { RelatorioPGR } from '../../types/relatorio';
import { TIPOS_RISCO, type ClassificacaoRisco } from '../../types/risco';
import {
  Badge,
  Card,
  Loading,
  PageError,
  PageHeader,
  StatCard,
  useDocumentTitle,
} from '../components';
import { baixarArquivo } from '../html';
import { openInfoModal } from '../modal';
import { showToast, toastErro } from '../toast';

const CLASSIFICACOES: readonly ClassificacaoRisco[] = ['CRITICO', 'ALTO', 'MODERADO', 'BAIXO'];

export const PgrPage = () => {
  useDocumentTitle('Relatório PGR');
  const [relatorio, setRelatorio] = useState<RelatorioPGR | null>(null);
  const [erro, setErro] = useState<string | null>(null);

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

  if (erro) return <PageError titulo="Relatório PGR" mensagem={erro} />;
  if (!relatorio) return <Loading variant="dashboard" />;

  const { empresa, resumo } = relatorio;
  const nomeBase = `pgr-${empresa.cnpj}-${new Date().toISOString().slice(0, 10)}`;
  const tiposPresentes = TIPOS_RISCO.filter((tipo) => resumo.porTipo[tipo] > 0);

  const verHtml = async (): Promise<void> => {
    try {
      const html = await relatorioApi.pgrHtml();
      openInfoModal({
        titulo: 'Relatório PGR — HTML',
        tamanho: 'xl',
        corpo: (
          <iframe
            className="relatorio-preview"
            title="Pré-visualização do relatório PGR"
            sandbox=""
            srcDoc={html}
          />
        ),
        acoes: (
          <button
            type="button"
            className="form-dialog-btn form-dialog-btn-primary"
            onClick={() => {
              baixarArquivo(html, `${nomeBase}.html`, 'text/html');
              showToast('Relatório HTML baixado.');
            }}
          >
            Baixar
          </button>
        ),
      });
    } catch (error) {
      toastErro(error, 'Não foi possível gerar o relatório em HTML.');
    }
  };

  const verJson = (): void => {
    const json = JSON.stringify(relatorio, null, 2);
    openInfoModal({
      titulo: 'Relatório PGR — JSON',
      tamanho: 'xl',
      corpo: (
        <pre className="xml-viewer">
          <code>{json}</code>
        </pre>
      ),
      acoes: (
        <button
          type="button"
          className="form-dialog-btn form-dialog-btn-primary"
          onClick={() => {
            baixarArquivo(json, `${nomeBase}.json`, 'application/json');
            showToast('Relatório JSON baixado.');
          }}
        >
          Baixar
        </button>
      ),
    });
  };

  return (
    <>
      <PageHeader
        titulo="Relatório PGR"
        subtitulo={`Gerado em ${formatDateTime(relatorio.geradoEm)} · ${empresa.razaoSocial} · CNPJ ${formatCnpj(empresa.cnpj)}`}
        acoes={
          <>
            <button
              type="button"
              className="form-dialog-btn form-dialog-btn-secondary"
              onClick={() => void verHtml()}
            >
              HTML
            </button>
            <button
              type="button"
              className="form-dialog-btn form-dialog-btn-secondary"
              onClick={verJson}
            >
              JSON
            </button>
          </>
        }
      />

      <div className="stat-grid mb-4">
        <StatCard label="Riscos inventariados" valor={resumo.totalRiscos} />
        <StatCard label="Maior nível" valor={resumo.maiorNivel} detalhe="escala de 1 a 25" />
        {CLASSIFICACOES.map((classificacao) => (
          <StatCard
            key={classificacao}
            label={LABEL_CLASSIFICACAO[classificacao]}
            valor={resumo.porClassificacao[classificacao]}
            variant={
              resumo.porClassificacao[classificacao]
                ? VARIANT_CLASSIFICACAO[classificacao]
                : undefined
            }
          />
        ))}
      </div>

      {tiposPresentes.length ? (
        <Card classe="mb-4">
          <h2 className="card-section-title mb-3">Distribuição por natureza do agente</h2>
          <div className="d-flex flex-wrap gap-2">
            {tiposPresentes.map((tipo) => (
              <Badge
                key={tipo}
                estilo="design"
                label={`${LABEL_TIPO_RISCO[tipo]}: ${resumo.porTipo[tipo]}`}
                variant="secondary"
              />
            ))}
          </div>
        </Card>
      ) : (
        <Card classe="mb-4">
          <p className="detalhe-motivo mb-0">
            Nenhum risco inventariado ainda. Cadastre os riscos para montar o PGR.
          </p>
          <Link
            className="form-dialog-btn form-dialog-btn-primary form-dialog-btn-sm mt-3"
            to="/riscos"
          >
            Gerenciar riscos
          </Link>
        </Card>
      )}

      <div className="page-tabs-atalho">
        <p className="detalhe-motivo mb-0">
          Consulte o inventário priorizado e as medidas de controle sugeridas pela NR-01.
        </p>
        <Link
          className="form-dialog-btn form-dialog-btn-primary form-dialog-btn-sm"
          to="/pgr/inventario"
        >
          Ver inventário
        </Link>
      </div>
    </>
  );
};
