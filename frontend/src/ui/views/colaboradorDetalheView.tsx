import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { acidenteService } from '../../services/acidenteService';
import { asoService } from '../../services/asoService';
import { colaboradorService } from '../../services/colaboradorService';
import { eventoService } from '../../services/eventoService';
import {
  formatCrm,
  formatCpf,
  formatDate,
  formatDateTime,
  formatHora,
} from '../../services/format';
import {
  LABEL_RESULTADO_ASO,
  LABEL_SITUACAO_APTIDAO,
  LABEL_STATUS_EVENTO,
  LABEL_TIPO_ACIDENTE,
  LABEL_TIPO_EXAME,
  SIGLA_TIPO_EVENTO,
  VARIANT_RESULTADO_ASO,
  VARIANT_SITUACAO_APTIDAO,
  VARIANT_STATUS_EVENTO,
} from '../../services/labels';
import type { Acidente } from '../../types/acidente';
import type { AvaliacaoAptidao } from '../../types/aptidao';
import type { Aso } from '../../types/aso';
import type { Colaborador } from '../../types/colaborador';
import type { EventoESocial } from '../../types/evento';
import {
  Badge,
  Card,
  CardTabela,
  DefinitionList,
  Loading,
  PageError,
  PageHeader,
  Table,
  useDocumentTitle,
} from '../components';
import { showToast, toastErro } from '../toast';
import { abrirModalAcidente, CelulaCatDoAcidente } from './acidenteView';
import { abrirModalAso, CelulaEventoDoAso } from './asoView';
import { abrirModalColaborador, abrirModalDesligamento } from './colaboradorView';

interface DetalheDados {
  colaborador: Colaborador;
  asos: Aso[];
  acidentes: Acidente[];
  eventos: EventoESocial[];
  aptidao: AvaliacaoAptidao;
}

export const ColaboradorDetalhePage = () => {
  useDocumentTitle('Colaborador');
  const { id = '' } = useParams();
  const [dados, setDados] = useState<DetalheDados | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [gerandoAsoId, setGerandoAsoId] = useState<string | null>(null);
  const [gerandoCatId, setGerandoCatId] = useState<string | null>(null);

  const recarregar = useCallback(async (): Promise<void> => {
    const [colaborador, asos, acidentes, eventos] = await Promise.all([
      colaboradorService.buscar(id),
      asoService.listar(id),
      acidenteService.listar(id),
      eventoService.listar(),
    ]);
    const aptidao = await colaboradorService.aptidao(id);
    setDados({
      colaborador,
      asos,
      acidentes,
      eventos: eventos.filter((evento) => evento.colaboradorId === id),
      aptidao,
    });
  }, [id]);

  useEffect(() => {
    let ativo = true;
    setDados(null);
    setErro(null);
    void recarregar().catch((error: unknown) => {
      if (!ativo) return;
      setErro(error instanceof Error ? error.message : 'Não foi possível carregar esta página.');
    });
    return () => {
      ativo = false;
    };
  }, [recarregar]);

  if (erro) return <PageError titulo="Colaborador" mensagem={erro} />;
  if (!dados) return <Loading variant="detalhe" />;

  const { colaborador, asos, acidentes, eventos, aptidao } = dados;
  const ativo = colaboradorService.ativo(colaborador);

  const eventoDoAso = (asoId: string): EventoESocial | undefined =>
    eventos.find((evento) => evento.asoId === asoId);
  const eventoDoAcidente = (acidenteId: string): EventoESocial | undefined =>
    eventos.find((evento) => evento.acidenteId === acidenteId);

  const gerarEvento = async (asoId: string): Promise<void> => {
    setGerandoAsoId(asoId);
    try {
      await eventoService.gerarDeAso(asoId);
      showToast('Evento S-2220 gerado e validado contra o schema.');
      await recarregar();
    } catch (error) {
      toastErro(error, 'Não foi possível gerar o evento.');
    } finally {
      setGerandoAsoId(null);
    }
  };

  const gerarCat = async (acidenteId: string): Promise<void> => {
    setGerandoCatId(acidenteId);
    try {
      await eventoService.gerarDeAcidente(acidenteId);
      showToast('CAT (S-2210) gerada e validada contra o schema.');
      await recarregar();
    } catch (error) {
      toastErro(error, 'Não foi possível gerar a CAT.');
    } finally {
      setGerandoCatId(null);
    }
  };

  return (
    <>
      <PageHeader
        titulo={colaborador.nome}
        subtitulo={`${colaborador.cargo} · CPF ${formatCpf(colaborador.cpf)}`}
        voltar={{ href: '/colaboradores', label: 'Colaboradores' }}
        acoes={
          <>
            <button
              type="button"
              className="form-dialog-btn form-dialog-btn-text"
              onClick={() => abrirModalColaborador(colaborador, recarregar)}
            >
              Editar
            </button>
            {ativo ? (
              <button
                type="button"
                className="form-dialog-btn form-dialog-btn-warning"
                onClick={() => abrirModalDesligamento(colaborador, recarregar)}
              >
                Desligar
              </button>
            ) : (
              <Badge
                estilo="design"
                label={`Desligado · ${formatDate(colaborador.dataDemissao)}`}
                variant="secondary"
              />
            )}
          </>
        }
      />

      <div className="row g-4 mb-4">
        <div className="col-lg-6">
          <Card>
            <h2 className="card-section-title mb-3">Dados cadastrais</h2>
            <DefinitionList
              itens={[
                { termo: 'CPF', valor: formatCpf(colaborador.cpf) },
                { termo: 'Cargo', valor: colaborador.cargo },
                { termo: 'Nascimento', valor: formatDate(colaborador.dataNascimento) },
                { termo: 'Admissão', valor: formatDate(colaborador.dataAdmissao) },
                {
                  termo: 'Vínculo',
                  valor: ativo ? (
                    <Badge estilo="design" label="Ativo" variant="success" />
                  ) : (
                    <Badge
                      estilo="design"
                      label={`Desligado · ${formatDate(colaborador.dataDemissao)}`}
                      variant="secondary"
                    />
                  ),
                },
              ]}
            />
          </Card>
        </div>
        <div className="col-lg-6">
          <Card>
            <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
              <h2 className="card-section-title mb-0">Aptidão para a função</h2>
              <Badge
                estilo="design"
                label={LABEL_SITUACAO_APTIDAO[aptidao.situacao]}
                variant={VARIANT_SITUACAO_APTIDAO[aptidao.situacao]}
              />
            </div>
            <p className="detalhe-motivo">{aptidao.motivo}</p>
            <DefinitionList
              itens={[
                {
                  termo: 'ASO vigente',
                  valor: aptidao.asoVigente
                    ? `${LABEL_TIPO_EXAME[aptidao.asoVigente.tipoExame]} · ${formatDate(aptidao.asoVigente.dataExame)}`
                    : '—',
                },
                {
                  termo: 'Periodicidade (NR-07)',
                  valor: aptidao.periodicidadeMeses ? `${aptidao.periodicidadeMeses} meses` : '—',
                },
                { termo: 'Próximo vencimento', valor: formatDate(aptidao.proximoVencimento) },
                {
                  termo: 'Dias para vencer',
                  valor:
                    aptidao.diasParaVencimento === null ? (
                      '—'
                    ) : aptidao.diasParaVencimento < 0 ? (
                      <Badge
                        estilo="design"
                        label={`${Math.abs(aptidao.diasParaVencimento)} dias em atraso`}
                        variant="danger"
                      />
                    ) : (
                      String(aptidao.diasParaVencimento)
                    ),
                },
              ]}
            />
          </Card>
        </div>
      </div>

      <div className="row g-4">
        <div className="col-lg-7">
          <CardTabela
            titulo="Histórico de ASOs"
            acoes={
              <button
                type="button"
                className="form-dialog-btn form-dialog-btn-primary form-dialog-btn-sm"
                onClick={() =>
                  abrirModalAso({
                    colaboradores: [colaborador],
                    colaboradorId: colaborador.id,
                    aoConcluir: recarregar,
                  })
                }
              >
                Registrar ASO
              </button>
            }
          >
            <Table
              estilo="design"
              colunas={['Data', 'Tipo', 'Resultado', 'Médico', 'eSocial']}
              linhas={asos.map((aso) => (
                <tr key={aso.id}>
                  <td>
                    <span className="lista-tabela-texto">{formatDate(aso.dataExame)}</span>
                  </td>
                  <td>
                    <span className="lista-tabela-texto">{LABEL_TIPO_EXAME[aso.tipoExame]}</span>
                  </td>
                  <td>
                    <Badge
                      estilo="design"
                      label={LABEL_RESULTADO_ASO[aso.resultado]}
                      variant={VARIANT_RESULTADO_ASO[aso.resultado]}
                    />
                  </td>
                  <td>
                    <div className="lista-tabela-principal">
                      <span className="lista-tabela-texto">{aso.medico}</span>
                      <span className="lista-tabela-subtitulo">{formatCrm(aso.crm)}</span>
                    </div>
                  </td>
                  <td>
                    <CelulaEventoDoAso
                      aso={aso}
                      evento={eventoDoAso(aso.id)}
                      onGerar={(asoId) => void gerarEvento(asoId)}
                      gerando={gerandoAsoId === aso.id}
                    />
                  </td>
                </tr>
              ))}
              vazio="Nenhum ASO registrado para este trabalhador."
            />
          </CardTabela>
        </div>

        <div className="col-lg-5">
          <CardTabela
            titulo="Eventos eSocial"
            acoes={
              <Link className="form-dialog-btn form-dialog-btn-text form-dialog-btn-sm" to="/esocial">
                Acompanhar
              </Link>
            }
          >
            <Table
              estilo="design"
              colunas={['Evento', 'Status', 'Retorno', 'Envio']}
              linhas={eventos.map((evento) => (
                <tr key={evento.id}>
                  <td>
                    <span className="lista-tabela-titulo">
                      {SIGLA_TIPO_EVENTO[evento.tipoEvento]}
                    </span>
                  </td>
                  <td>
                    <Badge
                      estilo="design"
                      label={LABEL_STATUS_EVENTO[evento.status]}
                      variant={VARIANT_STATUS_EVENTO[evento.status]}
                    />
                  </td>
                  <td>
                    {evento.protocolo ? (
                      <span className="lista-tabela-texto mono">{evento.protocolo}</span>
                    ) : evento.mensagemErro ? (
                      <span className="lista-tabela-texto text-danger">{evento.mensagemErro}</span>
                    ) : (
                      <span className="lista-tabela-subtitulo">—</span>
                    )}
                  </td>
                  <td>
                    <span className="lista-tabela-texto">{formatDateTime(evento.dataEnvio)}</span>
                  </td>
                </tr>
              ))}
              vazio="Nenhum evento gerado para este trabalhador."
            />
          </CardTabela>
        </div>

        <div className="col-12">
          <CardTabela
            titulo="Acidentes de trabalho"
            acoes={
              <button
                type="button"
                className="form-dialog-btn form-dialog-btn-primary form-dialog-btn-sm"
                onClick={() =>
                  abrirModalAcidente({
                    colaboradores: [colaborador],
                    colaboradorId: colaborador.id,
                    aoConcluir: recarregar,
                  })
                }
              >
                Registrar acidente
              </button>
            }
          >
            <Table
              estilo="design"
              colunas={['Ocorrência', 'Natureza', 'Comunicação', 'eSocial']}
              linhas={acidentes.map((acidente) => (
                <tr key={acidente.id}>
                  <td>
                    <div className="lista-tabela-principal">
                      <span className="lista-tabela-titulo">{formatDate(acidente.dataAcidente)}</span>
                      <span className="lista-tabela-subtitulo">
                        {formatHora(acidente.horaAcidente)}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="lista-tabela-principal">
                      <span className="lista-tabela-texto">
                        {LABEL_TIPO_ACIDENTE[acidente.tipoAcidente]}
                      </span>
                      <span className="lista-tabela-subtitulo">{acidente.localAcidente}</span>
                    </div>
                  </td>
                  <td>
                    <div className="d-flex flex-wrap gap-1">
                      {acidente.obito ? (
                        <Badge estilo="design" label="Óbito" variant="dark" />
                      ) : null}
                      <Badge
                        estilo="design"
                        label={
                          acidenteService.prazoExpirado(acidente) ? 'Prazo expirado' : 'No prazo'
                        }
                        variant={acidenteService.prazoExpirado(acidente) ? 'danger' : 'success'}
                      />
                    </div>
                  </td>
                  <td>
                    <CelulaCatDoAcidente
                      acidente={acidente}
                      evento={eventoDoAcidente(acidente.id)}
                      onGerar={(acidenteId) => void gerarCat(acidenteId)}
                      gerando={gerandoCatId === acidente.id}
                    />
                  </td>
                </tr>
              ))}
              vazio="Nenhum acidente registrado para este trabalhador."
            />
          </CardTabela>
        </div>
      </div>
    </>
  );
};
