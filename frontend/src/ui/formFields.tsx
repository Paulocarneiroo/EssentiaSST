import type {
  ChangeEvent,
  FocusEvent,
  FormEvent,
  HTMLAttributes,
  InvalidEvent,
  ReactNode,
} from 'react';

interface CampoBase {
  name: string;
  label: string;
  /** Largura em colunas do grid do Bootstrap (12 = linha inteira). */
  col?: number;
  required?: boolean;
  help?: string;
  disabled?: boolean;
  /** Mensagem de erro exibida abaixo do campo (estilo design system). */
  error?: string;
}

export interface CampoTexto extends CampoBase {
  value?: string | number | null;
  type?: 'text' | 'email' | 'password' | 'date' | 'time' | 'number';
  placeholder?: string;
  maxlength?: number;
  minLength?: number;
  min?: number | string;
  max?: number | string;
  step?: number;
  pattern?: string;
  title?: string;
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
  onInput?: (event: FormEvent<HTMLInputElement>) => void;
  onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
  onInvalid?: (event: InvalidEvent<HTMLInputElement>) => void;
}

export interface Opcao {
  value: string | number;
  label: string;
}

export interface CampoSelect extends CampoBase {
  options: Opcao[];
  value?: string | number | null;
  placeholder?: string;
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
  onBlur?: (event: FocusEvent<HTMLSelectElement>) => void;
  onInvalid?: (event: InvalidEvent<HTMLSelectElement>) => void;
}

export interface CampoTextarea extends CampoBase {
  value?: string | null;
  rows?: number;
  maxlength?: number;
  placeholder?: string;
  onInput?: (event: FormEvent<HTMLTextAreaElement>) => void;
  onBlur?: (event: FocusEvent<HTMLTextAreaElement>) => void;
  onInvalid?: (event: InvalidEvent<HTMLTextAreaElement>) => void;
}

export interface CampoCheck {
  name: string;
  label: string;
  checked?: boolean;
  col?: number;
  help?: string;
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
}

const HelpText = ({ name, help }: { name: string; help?: string }) =>
  help ? (
    <div id={`${name}-help`} className="form-text">
      {help}
    </div>
  ) : null;

const ErrorText = ({ name, error }: { name: string; error?: string }) =>
  error ? (
    <div id={`${name}-error`} className="form-error" role="alert">
      {error}
    </div>
  ) : null;

const Wrapper = ({ col, children }: { col: number; children: ReactNode }) => (
  <div className={`col-md-${col}`}>{children}</div>
);

const Rotulo = ({
  name,
  label,
  required,
}: {
  name: string;
  label: string;
  required?: boolean;
}) => (
  <label htmlFor={name} className="form-label">
    {label}
    {required ? (
      <>
        {' '}
        <span className="required-mark">*</span>
      </>
    ) : null}
  </label>
);

export const TextField = ({
  name,
  label,
  col = 6,
  value,
  type = 'text',
  required = false,
  placeholder,
  maxlength,
  minLength,
  min,
  max,
  step,
  pattern,
  title,
  inputMode,
  autoComplete,
  onInput,
  onBlur,
  onInvalid,
  help,
  error,
  disabled = false,
}: CampoTexto) => {
  const describedBy = [error ? `${name}-error` : null, help ? `${name}-help` : null]
    .filter(Boolean)
    .join(' ');

  return (
    <Wrapper col={col}>
      <Rotulo name={name} label={label} required={required} />
      <input
        type={type}
        className={`form-control${error ? ' is-invalid' : ''}`}
        id={name}
        name={name}
        defaultValue={value ?? ''}
        placeholder={placeholder}
        maxLength={maxlength}
        minLength={minLength}
        min={min}
        max={max}
        step={step}
        pattern={pattern}
        title={title}
        inputMode={inputMode}
        autoComplete={autoComplete}
        required={required}
        disabled={disabled}
        onInput={onInput}
        onBlur={onBlur}
        onInvalid={onInvalid}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
      />
      <ErrorText name={name} error={error} />
      {!error ? <HelpText name={name} help={help} /> : null}
    </Wrapper>
  );
};

export const SelectField = ({
  name,
  label,
  options,
  col = 6,
  value,
  required = false,
  placeholder = 'Selecione',
  help,
  error,
  disabled = false,
  onChange,
  onBlur,
  onInvalid,
}: CampoSelect) => {
  const describedBy = [error ? `${name}-error` : null, help ? `${name}-help` : null]
    .filter(Boolean)
    .join(' ');

  return (
    <Wrapper col={col}>
      <Rotulo name={name} label={label} required={required} />
      <select
        className={`form-select${error ? ' is-invalid' : ''}`}
        id={name}
        name={name}
        defaultValue={value === null || value === undefined ? '' : String(value)}
        required={required}
        disabled={disabled}
        onChange={onChange}
        onBlur={onBlur}
        onInvalid={onInvalid}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
      >
        <option value="">{placeholder}</option>
        {options.map((opcao) => (
          <option key={String(opcao.value)} value={String(opcao.value)}>
            {opcao.label}
          </option>
        ))}
      </select>
      <ErrorText name={name} error={error} />
      {!error ? <HelpText name={name} help={help} /> : null}
    </Wrapper>
  );
};

export const TextareaField = ({
  name,
  label,
  col = 12,
  value,
  rows = 3,
  required = false,
  maxlength,
  placeholder,
  help,
  error,
  disabled = false,
  onInput,
  onBlur,
  onInvalid,
}: CampoTextarea) => {
  const describedBy = [error ? `${name}-error` : null, help ? `${name}-help` : null]
    .filter(Boolean)
    .join(' ');

  return (
    <Wrapper col={col}>
      <Rotulo name={name} label={label} required={required} />
      <textarea
        className={`form-control${error ? ' is-invalid' : ''}`}
        id={name}
        name={name}
        rows={rows}
        defaultValue={value ?? ''}
        maxLength={maxlength}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        onInput={onInput}
        onBlur={onBlur}
        onInvalid={onInvalid}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
      />
      <ErrorText name={name} error={error} />
      {!error ? <HelpText name={name} help={help} /> : null}
    </Wrapper>
  );
};

export const CheckField = ({
  name,
  label,
  checked = false,
  col = 6,
  help,
  onChange,
}: CampoCheck) => (
  <Wrapper col={col}>
    <label className="form-check-pill" htmlFor={name}>
      <input
        className="form-check-pill-input"
        type="checkbox"
        value="true"
        id={name}
        name={name}
        defaultChecked={checked}
        onChange={onChange}
      />
      <span className="form-check-pill-box" aria-hidden="true" />
      <span className="form-check-pill-label">{label}</span>
    </label>
    <HelpText name={name} help={help} />
  </Wrapper>
);

/** Título de seção dentro de um formulário longo (CAT). */
export const FieldsetTitle = ({ titulo }: { titulo: string }) => (
  <div className="col-12">
    <h3 className="form-section-title">{titulo}</h3>
  </div>
);

export const readString = (form: HTMLFormElement, campo: string): string =>
  String(new FormData(form).get(campo) ?? '').trim();

export const readNumber = (form: HTMLFormElement, campo: string): number =>
  Number(new FormData(form).get(campo) ?? 0);

export const readBoolean = (form: HTMLFormElement, campo: string): boolean =>
  new FormData(form).get(campo) === 'true';
