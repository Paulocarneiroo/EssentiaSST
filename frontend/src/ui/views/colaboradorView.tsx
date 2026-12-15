import { useCallback, useEffect, useState, type FocusEvent, type FormEvent, type InvalidEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  colaboradorService,
  type ColaboradorFormData,
} from '../../services/colaboradorService';
import { mensagemCpfInvalido, mensagemDataInvalida } from '../../services/documentos';
import { formatCpf, formatDate, hojeInput, maskCpf, onlyDigits, toDateInput } from '../../services/format';
import { LABEL_SITUACAO_APTIDAO, VARIANT_SITUACAO_APTIDAO } from '../../services/labels';
import { isAdmin } from '../../state/session';
import type { AvaliacaoAptidao } from '../../types/aptidao';
import type { Colaborador } from '../../types/colaborador';
import iconEye from '../../assets/icons/auth-eye.svg';
import iconCheck from '../../assets/icons/menu-check.svg';
import iconPencil from '../../assets/icons/menu-pencil.svg';
import iconSearch from '../../assets/icons/search-magnifier.svg';
import iconTrash from '../../assets/icons/menu-trash.svg';
import iconUserMinus from '../../assets/icons/menu-user-minus.svg';
import {
  Badge,
  FiltroSelect,
  Loading,
  MenuAcoes,
  PageError,
  PageHeader,
  Paginacao,
  Table,
  useDocumentTitle,
} from '../components';
import { readString, TextField } from '../formFields';
import { openConfirm, openFormModal } from '../modal';
import { showToast } from '../toast';

const OPCOES_FILTRO = [
  { valor: 'todos', label: 'Todos' },
  { valor: 'ativos', label: 'Ativos' },
  { valor: 'desligados', label: 'Desligados' },
] as const;

const ITENS_POR_PAGINA = 5;

const posicaoAposDigitos = (valor: string, quantidade: number): number => {
  if (quantidade <= 0) return 0;
  let vistos = 0;
  for (let i = 0; i < valor.length; i += 1) {
    if (/\d/.test(valor[i] ?? '')) {
      vistos += 1;
      if (vistos === quantidade) return i + 1;
    }
  }
  return valor.length;
};

const aplicarMascaraCpf = (input: HTMLInputElement): string => {
  const anterior = input.value;
  const caret = input.selectionStart ?? anterior.length;
  const digitosAntes = onlyDigits(anterior.slice(0, caret)).length;
  input.value = maskCpf(anterior);
  const proxima = posicaoAposDigitos(input.value, digitosAntes);
  input.setSelectionRange(proxima, proxima);
  const mensagem = mensagemCpfInvalido(input.value);
  input.setCustomValidity(mensagem);
  return mensagem;
};

const aplicarValidacaoData = (input: HTMLInputElement): string => {
  input.setCustomValidity('');
  const mensagem = mensagemDataInvalida(input);
  input.setCustomValidity(mensagem);
  return mensagem;
};

export const CamposColaborador = ({ colaborador }: { colaborador?: Colaborador }) => {
  const [erroCpf, setErroCpf] = useState('');
  const [erroNascimento, setErroNascimento] = useState('');
  const [erroAdmissao, setErroAdmissao] = useState('');

  const onInputCpf = (event: FormEvent<HTMLInputElement>): void => {
    const mensagem = aplicarMascaraCpf(event.currentTarget);
    // Enquanto digita, só destaca erro de dígito verificador (CPF completo).
    const completo = onlyDigits(event.currentTarget.value).length === 11;
    setErroCpf(completo ? mensagem : '');
  };

  const onBlurCpf = (event: FocusEvent<HTMLInputElement>): void => {
    const mensagem = aplicarMascaraCpf(event.currentTarget);
    setErroCpf(mensagem);
  };

  const onInvalidCpf = (event: InvalidEvent<HTMLInputElement>): void => {
    event.preventDefault();
    setErroCpf(event.currentTarget.validationMessage || mensagemCpfInvalido(event.currentTarget.value));
  };

  const onInputData =
    (setErro: (mensagem: string) => void) =>
    (event: FormEvent<HTMLInputElement>): void => {
      setErro(aplicarValidacaoData(event.currentTarget));
    };

  const onBlurData =
    (setErro: (mensagem: string) => void) =>
    (event: FocusEvent<HTMLInputElement>): void => {
      setErro(aplicarValidacaoData(event.currentTarget));
    };

  const onInvalidData =
    (setErro: (mensagem: string) => void) =>
    (event: InvalidEvent<HTMLInputElement>): void => {
      event.preventDefault();
      setErro(event.currentTarget.validationMessage || 'Informe uma data válida.');
    };

  return (
    <>
      <TextField name="nome" label="Nome completo" col={12} required value={colaborador?.nome} />
      <TextField
        name="cpf"
        label="CPF"
        col={12}
        required
        maxlength={14}
        inputMode="numeric"
        autoComplete="off"
        placeholder="000.000.000-00"
        value={colaborador ? formatCpf(colaborador.cpf) : ''}
        error={erroCpf}
        onInput={onInputCpf}
        onBlur={onBlurCpf}
        onInvalid={onInvalidCpf}
      />
      <TextField name="cargo" label="Cargo" col={12} required value={colaborador?.cargo} />
      <TextField
        name="dataNascimento"
        label="Data de nascimento"
        type="date"
        col={12}
        required
        max={hojeInput()}
        value={toDateInput(colaborador?.dataNascimento)}
        error={erroNascimento}
        onInput={onInputData(setErroNascimento)}
        onBlur={onBlurData(setErroNascimento)}
        onInvalid={onInvalidData(setErroNascimento)}
      />
      <TextField
        name="dataAdmissao"
        label="Data de admissão"
        type="date"
        col={12}
        required
        max={hojeInput()}
        value={toDateInput(colaborador?.dataAdmissao)}
        error={erroAdmissao}
        onInput={onInputData(setErroAdmissao)}
        onBlur={onBlurData(setErroAdmissao)}
        onInvalid={onInvalidData(setErroAdmissao)}
      />
      {colaborador && !colaboradorService.ativo(colaborador) ? (
        <TextField
          name="dataDemissao"
          label="Data de demissão"
          type="date"
          col={12}
          required
          value={toDateInput(colaborador.dataDemissao)}
          help="Para reativar o colaborador, use a ação Reativar na listagem."
        />
      ) : null}
    </>
  );
};

export const lerColaboradorForm = (form: HTMLFormElement): ColaboradorFormData => ({
  nome: readString(form, 'nome'),
  cpf: readString(form, 'cpf'),
  cargo: readString(form, 'cargo'),
  dataNascimento: readString(form, 'dataNascimento'),
  dataAdmissao: readString(form, 'dataAdmissao'),
  dataDemissao: readString(form, 'dataDemissao') || null,
});

export const abrirModalColaborador = (
  colaborador: Colaborador | undefined,
  aoConcluir: () => Promise<void> | void,
): void => {
  openFormModal({
    titulo: colaborador ? 'Editar colaborador' : 'Novo colaborador',
    subtitulo: colaborador
      ? `${colaborador.cargo} · ${formatCpf(colaborador.cpf)}`
      : undefined,
    estilo: 'design',
    campos: <CamposColaborador colaborador={colaborador} />,
    confirmLabel: colaborador ? 'Salvar dados' : 'Cadastrar',
    onConfirm: async (form) => {
      const dados = lerColaboradorForm(form);
      if (colaborador) {
        await colaboradorService.atualizar(colaborador.id, dados);
        showToast('Colaborador atualizado.');
      } else {
        await colaboradorService.criar(dados);
        showToast('Colaborador cadastrado.');
      }
      await aoConcluir();
    },
  });
};

export const abrirModalDesligamento = (
  colaborador: Colaborador,
  aoConcluir: () => Promise<void> | void,
): void => {
  openFormModal({
    titulo: 'Desligar colaborador',
    subtitulo: colaborador.nome,
    estilo: 'design',
    confirmLabel: 'Desligar',
    campos: (
      <>
        <p className="form-dialog-message">
          O desligamento registra a data de demissão e mantém todo o histórico de ASOs, acidentes e
          eventos do trabalhador.
        </p>
        <TextField
          name="dataDemissao"
          label="Data de demissão"
          type="date"
          col={12}
          required
          value={hojeInput()}
        />
      </>
    ),
    onConfirm: async (form) => {
      await colaboradorService.desligar(colaborador.id, readString(form, 'dataDemissao'));
      showToast('Desligamento registrado.');
      await aoConcluir();
    },
  });
};

type Filtro = 'ativos' | 'desligados' | 'todos';

export const ColaboradorPage = () => {
  useDocumentTitle('Colaboradores');
  const navigate = useNavigate();
  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const [aptidoes, setAptidoes] = useState<Map<string, AvaliacaoAptidao>>(new Map());
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async (): Promise<void> => {
    const lista = await colaboradorService.listar();
    const mapa = await colaboradorService.aptidoes(
      lista.filter(colaboradorService.ativo).map((colaborador) => colaborador.id),
    );
    setColaboradores(lista);
    setAptidoes(mapa);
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

  if (erro) return <PageError titulo="Colaboradores" mensagem={erro} />;
  if (carregando) return <Loading variant="lista" />;

  const visiveis = colaboradores
    .filter((colaborador) => {
      const ativo = colaboradorService.ativo(colaborador);
      if (filtro === 'ativos') return ativo;
      if (filtro === 'desligados') return !ativo;
      return true;
    })
    .filter((colaborador) => {
      const termo = busca.trim().toLowerCase();
      if (!termo) return true;
      const digitos = onlyDigits(termo);
      const bateNome = colaborador.nome.toLowerCase().includes(termo);
      const bateCpf = digitos.length > 0 && onlyDigits(colaborador.cpf).includes(digitos);
      return bateNome || bateCpf;
    });

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / ITENS_POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const inicioIndice = (paginaAtual - 1) * ITENS_POR_PAGINA;
  const paginaItens = visiveis.slice(inicioIndice, inicioIndice + ITENS_POR_PAGINA);
  const inicioExibicao = visiveis.length === 0 ? 0 : inicioIndice + 1;
  const fimExibicao = Math.min(inicioIndice + ITENS_POR_PAGINA, visiveis.length);

  const reativar = async (colaborador: Colaborador): Promise<void> => {
    const confirmado = await openConfirm({
      titulo: 'Reativar colaborador',
      subtitulo: colaborador.nome,
      mensagem:
        'A data de demissão será removida e o colaborador voltará a ser considerado ativo na empresa.',
      confirmLabel: 'Reativar',
      variant: 'primary',
      estilo: 'design',
    });
    if (!confirmado) return;
    await colaboradorService.reativar(colaborador.id);
    showToast('Colaborador reativado.');
    await recarregar();
  };

  const remover = async (colaborador: Colaborador): Promise<void> => {
    const confirmado = await openConfirm({
      titulo: 'Remover colaborador',
      subtitulo: colaborador.nome,
      mensagem:
        'Excluir apaga também ASOs, acidentes e eventos vinculados. Para encerrar o vínculo sem perder o histórico, use "Desligar".',
      confirmLabel: 'Excluir definitivamente',
      cancelLabel: 'Cancelar',
      variant: 'danger',
      estilo: 'design',
    });
    if (!confirmado) return;
    await colaboradorService.remover(colaborador.id);
    showToast('Colaborador removido.');
    await recarregar();
  };

  return (
    <>
      <PageHeader
        titulo="Colaboradores"
        subtitulo="Base de trabalhadores da sua empresa e a situação de aptidão de cada um."
        acoes={
          <button
            type="button"
            className="form-dialog-btn form-dialog-btn-primary"
            onClick={() => abrirModalColaborador(undefined, recarregar)}
          >
            Novo colaborador
          </button>
        }
      />

      <div className="lista-filtros mb-3">
        <div className="lista-filtros-busca">
          <label className="busca-campo">
            <span className="busca-campo-icone" aria-hidden="true">
              <img src={iconSearch} alt="" width={24} height={24} />
            </span>
            <input
              type="search"
              className="busca-campo-input"
              placeholder="Buscar por nome ou CPF"
              aria-label="Buscar colaborador"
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
            ariaLabel="Filtrar por vínculo"
          />
        </div>
      </div>

      <Table
        estilo="design"
        colunas={['Colaborador', 'CPF', 'Admissão', 'Aptidão', 'Vínculo', 'Ações']}
        linhas={paginaItens.map((colaborador) => {
          const ativo = colaboradorService.ativo(colaborador);
          const avaliacao = aptidoes.get(colaborador.id);
          return (
            <tr key={colaborador.id}>
              <td>
                <div className="lista-tabela-principal">
                  <Link className="lista-tabela-titulo" to={`/colaboradores/${colaborador.id}`}>
                    {colaborador.nome}
                  </Link>
                  <span className="lista-tabela-subtitulo">{colaborador.cargo}</span>
                </div>
              </td>
              <td>
                <span className="lista-tabela-texto">{formatCpf(colaborador.cpf)}</span>
              </td>
              <td>
                <span className="lista-tabela-texto">{formatDate(colaborador.dataAdmissao)}</span>
              </td>
              <td>
                {avaliacao ? (
                  <Badge
                    estilo="design"
                    label={LABEL_SITUACAO_APTIDAO[avaliacao.situacao]}
                    variant={VARIANT_SITUACAO_APTIDAO[avaliacao.situacao]}
                  />
                ) : (
                  <span className="lista-tabela-subtitulo">—</span>
                )}
              </td>
              <td>
                {ativo ? (
                  <Badge estilo="design" label="Ativo" variant="success" />
                ) : (
                  <Badge
                    estilo="design"
                    label={`Desligado · ${formatDate(colaborador.dataDemissao)}`}
                    variant="secondary"
                  />
                )}
              </td>
              <td>
                <MenuAcoes
                  rotulo={`Ações de ${colaborador.nome}`}
                  itens={[
                    {
                      label: 'Ver colaborador',
                      icone: iconEye,
                      onClick: () => void navigate(`/colaboradores/${colaborador.id}`),
                    },
                    {
                      label: 'Editar',
                      icone: iconPencil,
                      onClick: () => abrirModalColaborador(colaborador, recarregar),
                    },
                    ativo
                      ? {
                          label: 'Desligar',
                          icone: iconUserMinus,
                          onClick: () => abrirModalDesligamento(colaborador, recarregar),
                        }
                      : {
                          label: 'Reativar',
                          icone: iconCheck,
                          variante: 'sucesso' as const,
                          onClick: () => void reativar(colaborador),
                        },
                    ...(isAdmin()
                      ? [
                          {
                            label: 'Remover',
                            icone: iconTrash,
                            variante: 'perigo' as const,
                            onClick: () => void remover(colaborador),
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
          colaboradores.length === 0
            ? 'Nenhum colaborador cadastrado. Comece cadastrando o primeiro trabalhador.'
            : 'Nenhum colaborador corresponde ao filtro aplicado.'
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
