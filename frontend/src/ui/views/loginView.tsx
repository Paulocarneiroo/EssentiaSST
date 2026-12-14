import { useState, type FocusEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import iconArrowRight from '../../assets/icons/auth-arrow-right.svg';
import iconEmail from '../../assets/icons/auth-email.svg';
import iconEye from '../../assets/icons/auth-eye.svg';
import iconEyeSlash from '../../assets/icons/auth-eye-slash.svg';
import iconLock from '../../assets/icons/auth-lock.svg';
import iconSuccess from '../../assets/icons/auth-success.svg';
import fotoLogin from '../../assets/login-profissional.jpg';
import logoEssentia from '../../assets/logo-essentia-sst.png';
import { authService } from '../../services/authService';
import { mensagemCnpjInvalido } from '../../services/documentos';
import { maskCnae, maskCnpj, onlyDigits } from '../../services/format';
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
      <div className="col-12">
        <label htmlFor="email" className="auth-input-label">
          E-mail
        </label>
        <div className="auth-input">
          <span className="auth-input-icon" aria-hidden="true">
            <img src={iconEmail} alt="" width={24} height={24} />
          </span>
          <input
            type="email"
            className="auth-input-control"
            id="email"
            name="email"
            required
            placeholder="Insira seu E-mail"
            autoComplete="email"
          />
        </div>
      </div>
      <div className="col-12">
        <label htmlFor="senha" className="auth-input-label">
          Senha
        </label>
        <div className="auth-input">
          <span className="auth-input-icon" aria-hidden="true">
            <img src={iconLock} alt="" width={24} height={24} />
          </span>
          <input
            type={senhaVisivel ? 'text' : 'password'}
            className="auth-input-control"
            id="senha"
            name="senha"
            required
            placeholder="Insira sua senha"
            autoComplete="current-password"
          />
          <button
            type="button"
            className="auth-input-toggle"
            onClick={() => setSenhaVisivel((visivel) => !visivel)}
            aria-label={senhaVisivel ? 'Ocultar senha' : 'Mostrar senha'}
            aria-pressed={senhaVisivel}
          >
            <img
              src={senhaVisivel ? iconEyeSlash : iconEye}
              alt=""
              width={24}
              height={24}
            />
          </button>
        </div>
      </div>
      <div className="col-12">
        <div className="auth-options">
          <label className="auth-remember">
            <input type="checkbox" className="auth-remember-check" tabIndex={-1} readOnly />
            <span>Lembrar meu acesso</span>
          </label>
          <button type="button" className="auth-forgot">
            Esqueci minha senha
          </button>
        </div>
      </div>
      <div className="col-12">
        <button type="submit" className="auth-submit" disabled={busy}>
          {busy ? (
            <>
              <span className="spinner-border spinner-border-sm" aria-hidden="true" />
              {carregando}
            </>
          ) : (
            <>
              <span>Entrar no sistema</span>
              <span className="auth-submit-icon" aria-hidden="true">
                <img src={iconArrowRight} alt="" width={24} height={24} />
              </span>
            </>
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

const aplicarMascaraCnae = (input: HTMLInputElement): void => {
  const anterior = input.value;
  const caret = input.selectionStart ?? anterior.length;
  const digitosAntes = onlyDigits(anterior.slice(0, caret)).length;
  input.value = maskCnae(anterior);
  const proxima = posicaoAposDigitos(input.value, digitosAntes);
  input.setSelectionRange(proxima, proxima);
};

const onInputCnae = (event: FormEvent<HTMLInputElement>): void => {
  aplicarMascaraCnae(event.currentTarget);
};

const FormularioNovaConta = ({ onSucesso }: { onSucesso: () => void }) => {
  const [senhaVisivel, setSenhaVisivel] = useState(false);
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
      onSucesso();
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
      <TextField
        name="cnae"
        label="CNAE"
        col={6}
        required
        maxlength={9}
        placeholder="4541-2/06"
        inputMode="numeric"
        autoComplete="off"
        onInput={onInputCnae}
      />
      <FieldsetTitle titulo="Administrador da conta" />
      <TextField name="nome" label="Nome completo" col={12} required />
      <div className="col-md-6">
        <label htmlFor="emailAdmin" className="auth-input-label">
          E-mail
        </label>
        <div className="auth-input">
          <span className="auth-input-icon" aria-hidden="true">
            <img src={iconEmail} alt="" width={24} height={24} />
          </span>
          <input
            type="email"
            className="auth-input-control"
            id="emailAdmin"
            name="emailAdmin"
            required
            placeholder="Insira seu E-mail"
            autoComplete="email"
          />
        </div>
      </div>
      <div className="col-md-6">
        <label htmlFor="senhaAdmin" className="auth-input-label">
          Senha
        </label>
        <div className="auth-input">
          <span className="auth-input-icon" aria-hidden="true">
            <img src={iconLock} alt="" width={24} height={24} />
          </span>
          <input
            type={senhaVisivel ? 'text' : 'password'}
            className="auth-input-control"
            id="senhaAdmin"
            name="senhaAdmin"
            required
            placeholder="Insira sua senha"
            autoComplete="new-password"
            minLength={8}
            pattern="(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,}"
            title="Mínimo 8 caracteres, 1 maiúscula e 1 caractere especial"
            aria-describedby="senhaAdmin-help"
          />
          <button
            type="button"
            className="auth-input-toggle"
            onClick={() => setSenhaVisivel((visivel) => !visivel)}
            aria-label={senhaVisivel ? 'Ocultar senha' : 'Mostrar senha'}
            aria-pressed={senhaVisivel}
          >
            <img
              src={senhaVisivel ? iconEyeSlash : iconEye}
              alt=""
              width={24}
              height={24}
            />
          </button>
        </div>
        <div id="senhaAdmin-help" className="form-text">
          Mínimo 8 caracteres, 1 maiúscula e 1 caractere especial.
        </div>
      </div>
      <div className="col-12">
        <button type="submit" className="auth-submit" disabled={busy}>
          {busy ? (
            <>
              <span className="spinner-border spinner-border-sm" aria-hidden="true" />
              {carregando}
            </>
          ) : (
            'Criar conta'
          )}
        </button>
      </div>
    </form>
  );
};

const ContaCriada = ({ onIrLogin }: { onIrLogin: () => void }) => (
  <div className="auth-success" role="status">
    <div className="auth-success-header">
      <h2 className="auth-success-title">Conta criada com sucesso</h2>
      <p className="auth-success-text">
        Sua conta foi criada com sucesso. Você já pode acessar o sistema com o
        e-mail e a senha cadastrados.
      </p>
    </div>
    <div className="auth-success-icon" aria-hidden="true">
      <img src={iconSuccess} alt="" width={100} height={100} />
    </div>
    <button type="button" className="auth-submit" onClick={onIrLogin}>
      Ir para o login
    </button>
  </div>
);

export const LoginPage = () => {
  const [modo, setModo] = useState<'login' | 'cadastro' | 'sucesso'>('login');
  useDocumentTitle(
    modo === 'cadastro' ? 'Cadastre-se' : modo === 'sucesso' ? 'Conta criada' : 'Entrar',
  );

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
            <img
              className="auth-brand-logo"
              src={logoEssentia}
              alt="EssentiaSST"
              width={176}
              height={176}
            />
          </div>

          {modo === 'login' ? (
            <>
              <FormularioLogin />
              <p className="auth-switch">
                Não possui acesso?{' '}
                <button
                  type="button"
                  className="auth-switch-link"
                  onClick={() => setModo('cadastro')}
                >
                  Cadastre-se
                </button>
              </p>
            </>
          ) : null}

          {modo === 'cadastro' ? (
            <>
              <FormularioNovaConta onSucesso={() => setModo('sucesso')} />
              <p className="auth-switch">
                Já possui acesso?{' '}
                <button
                  type="button"
                  className="auth-switch-link"
                  onClick={() => setModo('login')}
                >
                  Entrar
                </button>
              </p>
            </>
          ) : null}

          {modo === 'sucesso' ? (
            <ContaCriada onIrLogin={() => setModo('login')} />
          ) : null}
        </div>
      </section>
    </div>
  );
};
