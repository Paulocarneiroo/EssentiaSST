import {
  cloneElement,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Modal as BsModal } from 'bootstrap';
import iconClose from '../assets/icons/modal-close.svg';
import { aplicarErroNoCampo, resolverCampoDoErro } from './formFieldErrors';

export { FormFieldError } from './formFieldErrors';

type Tamanho = 'sm' | 'md' | 'lg' | 'xl';

const classeTamanho = (tamanho: Tamanho): string => (tamanho === 'md' ? '' : `modal-${tamanho}`);

/** Props injetadas no conteúdo quando `semRodape` está ativo (ex.: wizard). */
export interface FormModalCamposProps {
  erroModal?: string | null;
  busy?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
}

export interface FormModalOptions {
  titulo: string;
  subtitulo?: string;
  campos: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tamanho?: Tamanho;
  /** Layout alinhado ao design system (ex.: cadastro de colaborador). */
  estilo?: 'padrao' | 'design';
  /**
   * Omite o rodapé padrão; `campos` deve renderizar body + footer
   * (recebe erroModal/busy/confirmLabel/cancelLabel via cloneElement).
   */
  semRodape?: boolean;
  /** Lança para manter o modal aberto exibindo a mensagem do erro. */
  onConfirm: (form: HTMLFormElement) => Promise<void>;
}

export interface ConfirmOptions {
  titulo: string;
  /** Linha secundária no cabeçalho (ex.: nome do colaborador). */
  subtitulo?: string;
  mensagem: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary' | 'warning';
  /** Layout alinhado ao design system (cabeçalho, corpo e rodapé). */
  estilo?: 'padrao' | 'design';
}

export interface InfoModalOptions {
  titulo: string;
  corpo: ReactNode;
  tamanho?: Tamanho;
  acoes?: ReactNode;
}

type ModalPedido =
  | { tipo: 'form'; opcoes: FormModalOptions }
  | { tipo: 'confirm'; opcoes: ConfirmOptions; resolver: (valor: boolean) => void }
  | { tipo: 'info'; opcoes: InfoModalOptions };

let abrir: ((pedido: ModalPedido) => void) | null = null;

export const openFormModal = (opcoes: FormModalOptions): void => {
  abrir?.({ tipo: 'form', opcoes });
};

export const openConfirm = (opcoes: ConfirmOptions): Promise<boolean> =>
  new Promise((resolve) => {
    if (!abrir) {
      resolve(false);
      return;
    }
    abrir({ tipo: 'confirm', opcoes, resolver: resolve });
  });

export const openInfoModal = (opcoes: InfoModalOptions): void => {
  abrir?.({ tipo: 'info', opcoes });
};

const useBootstrapModal = (aoOcultar: () => void) => {
  const ref = useRef<HTMLDivElement>(null);
  const instancia = useRef<BsModal | null>(null);
  const aoOcultarRef = useRef(aoOcultar);
  aoOcultarRef.current = aoOcultar;

  useEffect(() => {
    const elemento = ref.current;
    if (!elemento) return;

    let encerrado = false;
    const modal = new BsModal(elemento);
    instancia.current = modal;
    const handler = () => {
      if (!encerrado) aoOcultarRef.current();
    };
    elemento.addEventListener('hidden.bs.modal', handler);
    modal.show();

    return () => {
      encerrado = true;
      elemento.removeEventListener('hidden.bs.modal', handler);
      modal.dispose();
      instancia.current = null;
    };
  }, []);

  return { ref, hide: () => instancia.current?.hide() };
};

const FormModalView = ({
  opcoes,
  onClose,
}: {
  opcoes: FormModalOptions;
  onClose: () => void;
}) => {
  const { ref, hide } = useBootstrapModal(onClose);
  const [erro, setErro] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const {
    titulo,
    subtitulo,
    campos,
    confirmLabel = 'Salvar',
    cancelLabel = 'Cancelar',
    tamanho = 'lg',
    estilo = 'padrao',
    semRodape = false,
    onConfirm,
  } = opcoes;

  const camposComContexto =
    semRodape && isValidElement(campos)
      ? cloneElement(campos as ReactElement<FormModalCamposProps>, {
          erroModal: erro,
          busy,
          confirmLabel,
          cancelLabel,
        })
      : campos;

  const onSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const form = event.currentTarget;

    if (estilo === 'design') {
      // checkValidity dispara `invalid` nos campos; o handler com preventDefault
      // evita o tooltip nativo e mostra a mensagem vermelha do design system.
      if (!form.checkValidity()) {
        const primeiro = form.querySelector(':invalid');
        if (primeiro instanceof HTMLElement) primeiro.focus();
        return;
      }
    } else if (!form.reportValidity()) {
      return;
    }

    setErro(null);
    setBusy(true);

    try {
      await onConfirm(form);
      hide();
    } catch (error) {
      const mensagem =
        error instanceof Error ? error.message : 'Não foi possível concluir a operação.';
      const campo = resolverCampoDoErro(error);
      // No design system: erro de campo → vermelho abaixo do input.
      // Erro geral (ou modal sem handlers de campo) → alerta do topo.
      if (estilo === 'design' && campo && aplicarErroNoCampo(form, campo, mensagem)) {
        return;
      }
      setErro(mensagem);
    } finally {
      setBusy(false);
    }
  };

  if (estilo === 'design') {
    return (
      <div ref={ref} className="modal fade" tabIndex={-1} aria-hidden="true">
        <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable form-dialog">
          <div className="modal-content form-dialog-content">
            <form noValidate onSubmit={(event) => void onSubmit(event)}>
              <div className="form-dialog-header">
                <div className="form-dialog-header-copy">
                  <h2 className="form-dialog-title">{titulo}</h2>
                  {subtitulo ? <p className="form-dialog-subtitle">{subtitulo}</p> : null}
                </div>
                <button
                  type="button"
                  className="form-dialog-close"
                  data-bs-dismiss="modal"
                  aria-label="Fechar"
                >
                  <img src={iconClose} alt="" width={24} height={24} />
                </button>
              </div>
              {semRodape ? (
                camposComContexto
              ) : (
                <>
                  <div className="form-dialog-body">
                    <div className={`alert alert-danger${erro ? '' : ' d-none'}`} role="alert">
                      {erro}
                    </div>
                    <div className="form-dialog-fields">{campos}</div>
                  </div>
                  <div className="form-dialog-footer">
                    <button
                      type="button"
                      className="form-dialog-btn form-dialog-btn-text"
                      data-bs-dismiss="modal"
                    >
                      {cancelLabel}
                    </button>
                    <button
                      type="submit"
                      className="form-dialog-btn form-dialog-btn-primary"
                      disabled={busy}
                    >
                      {busy ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                          Salvando...
                        </>
                      ) : (
                        confirmLabel
                      )}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} className="modal fade" tabIndex={-1} aria-hidden="true">
      <div
        className={`modal-dialog modal-dialog-centered modal-dialog-scrollable ${classeTamanho(tamanho)}`}
      >
        <div className="modal-content">
          <form noValidate onSubmit={(event) => void onSubmit(event)}>
            <div className="modal-header">
              <h2 className="modal-title h5">{titulo}</h2>
              <button type="button" className="btn-close" data-bs-dismiss="modal" aria-label="Fechar" />
            </div>
            <div className="modal-body">
              <div className={`alert alert-danger${erro ? '' : ' d-none'}`} role="alert">
                {erro}
              </div>
              <div className="row g-3">{campos}</div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline-secondary" data-bs-dismiss="modal">
                {cancelLabel}
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                    Salvando...
                  </>
                ) : (
                  confirmLabel
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

const ConfirmModalView = ({
  opcoes,
  resolver,
  onClose,
}: {
  opcoes: ConfirmOptions;
  resolver: (valor: boolean) => void;
  onClose: () => void;
}) => {
  const confirmado = useRef(false);
  const { ref, hide } = useBootstrapModal(() => {
    resolver(confirmado.current);
    onClose();
  });
  const {
    titulo,
    subtitulo,
    mensagem,
    confirmLabel = 'Confirmar',
    cancelLabel = 'Cancelar',
    variant = 'danger',
    estilo = 'padrao',
  } = opcoes;

  const confirmar = () => {
    confirmado.current = true;
    hide();
  };

  if (estilo === 'design') {
    const acaoClasse =
      variant === 'primary'
        ? 'form-dialog-btn-primary'
        : variant === 'warning'
          ? 'form-dialog-btn-warning'
          : 'form-dialog-btn-danger';

    return (
      <div ref={ref} className="modal fade" tabIndex={-1} aria-hidden="true">
        <div className="modal-dialog modal-dialog-centered form-dialog">
          <div className="modal-content form-dialog-content">
            <div className="form-dialog-header">
              <div className="form-dialog-header-copy">
                <h2 className="form-dialog-title">{titulo}</h2>
                {subtitulo ? <p className="form-dialog-subtitle">{subtitulo}</p> : null}
              </div>
              <button
                type="button"
                className="form-dialog-close"
                data-bs-dismiss="modal"
                aria-label="Fechar"
              >
                <img src={iconClose} alt="" width={24} height={24} />
              </button>
            </div>
            <div className="form-dialog-body">
              <p className="form-dialog-message">{mensagem}</p>
            </div>
            <div className="form-dialog-footer">
              <button
                type="button"
                className="form-dialog-btn form-dialog-btn-text"
                data-bs-dismiss="modal"
              >
                {cancelLabel}
              </button>
              <button type="button" className={`form-dialog-btn ${acaoClasse}`} onClick={confirmar}>
                {confirmLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} className="modal fade" tabIndex={-1} aria-hidden="true">
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content">
          <div className="modal-header">
            <h2 className="modal-title h5">{titulo}</h2>
            <button type="button" className="btn-close" data-bs-dismiss="modal" aria-label="Fechar" />
          </div>
          <div className="modal-body">
            <p className="mb-0">{mensagem}</p>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-outline-secondary" data-bs-dismiss="modal">
              {cancelLabel}
            </button>
            <button type="button" className={`btn btn-${variant}`} onClick={confirmar}>
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const InfoModalView = ({
  opcoes,
  onClose,
}: {
  opcoes: InfoModalOptions;
  onClose: () => void;
}) => {
  const { ref } = useBootstrapModal(onClose);
  const { titulo, corpo, tamanho = 'lg', acoes } = opcoes;

  return (
    <div ref={ref} className="modal fade" tabIndex={-1} aria-hidden="true">
      <div
        className={`modal-dialog modal-dialog-centered modal-dialog-scrollable ${classeTamanho(tamanho)}`}
      >
        <div className="modal-content">
          <div className="modal-header">
            <h2 className="modal-title h5">{titulo}</h2>
            <button type="button" className="btn-close" data-bs-dismiss="modal" aria-label="Fechar" />
          </div>
          <div className="modal-body">{corpo}</div>
          <div className="modal-footer gap-2">
            <button
              type="button"
              className="form-dialog-btn form-dialog-btn-secondary"
              data-bs-dismiss="modal"
            >
              Fechar
            </button>
            {acoes}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ModalHost = () => {
  const [pedido, setPedido] = useState<ModalPedido | null>(null);

  useEffect(() => {
    abrir = setPedido;
    return () => {
      abrir = null;
    };
  }, []);

  if (!pedido) return <div id="modal-container" />;

  const fechar = () => setPedido(null);

  return (
    <div id="modal-container">
      {pedido.tipo === 'form' ? (
        <FormModalView opcoes={pedido.opcoes} onClose={fechar} />
      ) : null}
      {pedido.tipo === 'confirm' ? (
        <ConfirmModalView opcoes={pedido.opcoes} resolver={pedido.resolver} onClose={fechar} />
      ) : null}
      {pedido.tipo === 'info' ? (
        <InfoModalView opcoes={pedido.opcoes} onClose={fechar} />
      ) : null}
    </div>
  );
};
