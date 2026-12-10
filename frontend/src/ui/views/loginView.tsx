import { useState, type FocusEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import fotoLogin from '../../assets/login-profissional.jpg';
import { authService } from '../../services/authService';
import { mensagemCnpjInvalido } from '../../services/documentos';
import { maskCnpj, onlyDigits } from '../../services/format';
import { LABEL_GRAU_RISCO } from '../../services/labels';
import { useDocumentTitle } from '../components';
import { FieldsetTitle, readNumber, readString, SelectField, TextField } from '../formFields';
import { useFormSubmit } from '../forms';
import { showToast } from '../toast';

const OPCOES_GRAU_RISCO = [1, 2, 3, 4].map((grau) => ({
  value: grau,
  label: LABEL_GRAU_RISCO[grau],
}));

const FormularioLogin = () => {
  const navigate = useNavigate();
  const [senhaVisivel, setSenhaVisivel] = useState(false);
  const { onSubmit, busy, erro, carregando } = useFormSubmit(
    async (form) => {
      await authService.login({
        email: readString(form, 'email'),
        senha: readString(form, 'senha'),
      });
      showToast('Bem-vindo de volta!');
      void navigate('/');
    },
    { carregando: 'Entrando...', erroPadrao: 'Não foi possível entrar.', erroInline: true },
  );

  return (
    <form className="row g-3" noValidate onSubmit={(event) => void onSubmit(event)}>
      <div className={`alert alert-danger col-12 mb-0${erro ? '' : ' d-none'}`} role="alert">
        {erro}
      </div>
      <TextField
        name="email"
        label="E-mail"
        type="email"
        col={12}
        required
        placeholder="Insira seu e-mail"
      />
      <div className="col-12">
        <label htmlFor="senha" className="form-label">
          Senha <span className="required-mark">*</span>
        </label>
        <div className="auth-password">
          <input
            type={senhaVisivel ? 'text' : 'password'}
            className="form-control"
            id="senha"
            name="senha"
            required
            autoComplete="current-password"
          />
          <button
            type="button"
            className="auth-password-toggle"
            onClick={() => setSenhaVisivel((visivel) => !visivel)}
            aria-label={senhaVisivel ? 'Ocultar senha' : 'Mostrar senha'}
          >
            {senhaVisivel ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
      </div>
      <div className="col-12 d-grid">
        <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
          {busy ? (
            <>
              <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
              {carregando}
            </>
          ) : (
            'Entrar no sistema'
          )}
        </button>
      </div>
    </form>
  );
};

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

const aplicarMascaraCnpj = (input: HTMLInputElement): void => {
  const anterior = input.value;
  const caret = input.selectionStart ?? anterior.length;
  const digitosAntes = onlyDigits(anterior.slice(0, caret)).length;
  input.value = maskCnpj(anterior);
  const proxima = posicaoAposDigitos(input.value, digitosAntes);
  input.setSelectionRange(proxima, proxima);
  input.setCustomValidity(mensagemCnpjInvalido(input.value));
};

const onInputCnpj = (event: FormEvent<HTMLInputElement>): void => {
  aplicarMascaraCnpj(event.currentTarget);
};

const onBlurCnpj = (event: FocusEvent<HTMLInputElement>): void => {
  const input = event.currentTarget;
  input.setCustomValidity(mensagemCnpjInvalido(input.value));
  if (onlyDigits(input.value).length > 0) {
    input.reportValidity();
  }
};

const FormularioNovaConta = () => {
  const navigate = useNavigate();
  const { onSubmit, busy, erro, carregando } = useFormSubmit(
    async (form) => {
      const campoCnpj = form.elements.namedItem('cnpj');
      if (campoCnpj instanceof HTMLInputElement) {
        aplicarMascaraCnpj(campoCnpj);
        if (!campoCnpj.checkValidity()) {
          campoCnpj.reportValidity();
          throw new Error(campoCnpj.validationMessage);
        }
      }
      await authService.criarConta({
        empresa: {
          cnpj: readString(form, 'cnpj'),
          razaoSocial: readString(form, 'razaoSocial'),
          nomeFantasia: readString(form, 'nomeFantasia'),
          cnae: readString(form, 'cnae'),
          grauRisco: readNumber(form, 'grauRisco'),
        },
        admin: {
          nome: readString(form, 'nome'),
          email: readString(form, 'emailAdmin'),
          senha: readString(form, 'senhaAdmin'),
        },
      });
      showToast('Conta criada com sucesso.');
      void navigate('/');
    },
    {
      carregando: 'Criando conta...',
      erroPadrao: 'Não foi possível criar a conta.',
      erroInline: true,
    },
  );

  return (
    <form className="row g-3" noValidate onSubmit={(event) => void onSubmit(event)}>
      <div className={`alert alert-danger col-12 mb-0${erro ? '' : ' d-none'}`} role="alert">
        {erro}
      </div>
      <FieldsetTitle titulo="Dados da empresa" />
      <TextField
        name="cnpj"
        label="CNPJ"
        col={6}
        required
        placeholder="00.000.000/0000-00"
        maxlength={18}
        inputMode="numeric"
        autoComplete="off"
        onInput={onInputCnpj}
        onBlur={onBlurCnpj}
      />
      <SelectField
        name="grauRisco"
        label="Grau de risco (NR-04)"
        col={6}
        options={OPCOES_GRAU_RISCO}
        required
      />
      <TextField name="razaoSocial" label="Razão social" col={12} required />
      <TextField name="nomeFantasia" label="Nome fantasia" col={6} required />
      <TextField name="cnae" label="CNAE" col={6} required maxlength={10} placeholder="4321500" />
      <FieldsetTitle titulo="Administrador da conta" />
      <TextField name="nome" label="Nome completo" col={12} required />
      <TextField name="emailAdmin" label="E-mail" type="email" col={6} required />
      <TextField
        name="senhaAdmin"
        label="Senha"
        type="password"
        col={6}
        required
        help="Mínimo de 6 caracteres."
      />
      <div className="col-12 d-grid">
        <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
          {busy ? (
            <>
              <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
              {carregando}
            </>
          ) : (
            'Criar conta e entrar'
          )}
        </button>
      </div>
    </form>
  );
};

export const LoginPage = () => {
  useDocumentTitle('Entrar');

  return (
    <div className="auth-shell">
      <aside className="auth-visual">
        <img
          src={fotoLogin}
          alt="Profissional de segurança do trabalho em um canteiro de obras"
        />
        <div className="auth-visual-copy">
          <h2>
            Segurança e saúde
            <br />
            no trabalho, em um só lugar.
          </h2>
        </div>
      </aside>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-brand">
            <h1>
              Essentia<span className="brand-accent">SST</span>
            </h1>
            <p>Gestão de Segurança e Saúde no Trabalho integrada ao eSocial.</p>
          </div>

          <ul className="nav nav-pills nav-fill auth-tabs mb-4" role="tablist">
            <li className="nav-item" role="presentation">
              <button
                className="nav-link active"
                data-bs-toggle="pill"
                data-bs-target="#painel-login"
                type="button"
                role="tab"
              >
                Entrar
              </button>
            </li>
            <li className="nav-item" role="presentation">
              <button
                className="nav-link"
                data-bs-toggle="pill"
                data-bs-target="#painel-conta"
                type="button"
                role="tab"
              >
                Primeiro acesso
              </button>
            </li>
          </ul>

          <div className="tab-content">
            <div className="tab-pane fade show active" id="painel-login" role="tabpanel">
              <FormularioLogin />
            </div>
            <div className="tab-pane fade" id="painel-conta" role="tabpanel">
              <FormularioNovaConta />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
