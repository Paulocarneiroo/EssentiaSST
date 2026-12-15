export const onlyDigits = (value: string): string => value.replace(/\D/g, '');

export const formatCpf = (cpf: string): string => {
  const digits = onlyDigits(cpf).padStart(11, '0').slice(0, 11);
  return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
};

/** Máscara progressiva `000.000.000-00` enquanto o CPF é digitado. */
export const maskCpf = (value: string): string => {
  const digits = onlyDigits(value).slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
};

export const formatCnpj = (cnpj: string): string => {
  const digits = onlyDigits(cnpj).padStart(14, '0').slice(0, 14);
  return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
};

/** Máscara progressiva `00.000.000/0000-00` enquanto o CNPJ é digitado. */
export const maskCnpj = (value: string): string => {
  const digits = onlyDigits(value).slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
};

/** Máscara progressiva `0000-0/00` enquanto o CNAE é digitado. */
export const maskCnae = (value: string): string => {
  const digits = onlyDigits(value).slice(0, 7);
  if (digits.length <= 4) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 5)}/${digits.slice(5)}`;
};

/** Siglas oficiais das Unidades Federativas do Brasil. */
export const UFS_BRASIL = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
] as const;

export type UfBrasil = (typeof UFS_BRASIL)[number];

export const isUfValida = (uf: string): uf is UfBrasil =>
  (UFS_BRASIL as readonly string[]).includes(uf.toUpperCase());

/** Monta a UF digitada aceitando só prefixos/siglas válidas. */
const filtrarUfCrm = (letras: string): string => {
  let uf = '';
  for (const letra of letras.toUpperCase().replace(/[^A-Z]/g, '')) {
    const candidato = `${uf}${letra}`;
    if (candidato.length > 2) break;
    const valido =
      candidato.length === 1
        ? UFS_BRASIL.some((sigla) => sigla.startsWith(candidato))
        : isUfValida(candidato);
    if (!valido) continue;
    uf = candidato;
    if (uf.length === 2) break;
  }
  return uf;
};

/**
 * Máscara progressiva `CRM-UF 00000` (ex.: CRM-PE 12345).
 * A UF só aceita siglas brasileiras válidas; o número tem até 10 dígitos.
 */
export const maskCrm = (value: string): string => {
  const limpo = value
    .toUpperCase()
    .replace(/^CRM[-\s]*/i, '')
    .replace(/[^A-Z0-9]/g, '');

  const uf = filtrarUfCrm(limpo.replace(/[^A-Z]/g, ''));
  const numero = limpo.replace(/[^0-9]/g, '').slice(0, 10);

  if (!uf && !numero) return '';
  if (!uf) return numero;
  if (uf.length < 2) return `CRM-${uf}`;
  if (!numero) return `CRM-${uf}`;
  return `CRM-${uf} ${numero}`;
};

/** Quebra `CRM-PE 12345` em CRM completo e UF; null se incompleto/inválido. */
export const parseCrmMascarado = (
  valor: string,
): { crm: string; ufCrm: UfBrasil } | null => {
  const mascarado = maskCrm(valor);
  const match = mascarado.match(/^CRM-([A-Z]{2}) (\d{1,10})$/);
  if (!match || !isUfValida(match[1] ?? '')) return null;
  return { crm: mascarado, ufCrm: match[1] as UfBrasil };
};

/** Mensagem de validação do CRM mascarado (vazio = válido). */
export const mensagemCrmInvalido = (valor: string): string => {
  const mascarado = maskCrm(valor);
  if (!mascarado) return 'Informe o CRM no formato CRM-UF 00000.';
  if (!/^CRM-[A-Z]{2}/.test(mascarado) || !isUfValida(mascarado.slice(4, 6))) {
    return 'Informe uma UF válida (ex.: PE, SP, RJ).';
  }
  if (!/^CRM-[A-Z]{2} \d{1,10}$/.test(mascarado)) {
    return 'Informe a UF e o número do CRM (ex.: CRM-PE 12345).';
  }
  return '';
};

/** Exibe CRM no formato `CRM-UF 00000`. */
export const formatCrm = (crm: string | null | undefined): string => {
  if (!crm?.trim()) return '—';
  const mascarado = maskCrm(crm);
  return mascarado || crm.trim();
};

/** Exibe CNAE no formato `4541-2/06`. */
export const formatCnae = (cnae: string | null | undefined): string => {
  if (!cnae) return '—';
  const digits = onlyDigits(cnae).slice(0, 7);
  if (digits.length === 0) return '—';
  return maskCnae(digits);
};

/** `2026-07-26T00:00:00.000Z` → `26/07/2026`. Datas do backend são UTC puro. */
export const formatDate = (date: string | null | undefined): string => {
  if (!date) return '—';
  const [year, month, day] = date.slice(0, 10).split('-');
  return day && month && year ? `${day}/${month}/${year}` : '—';
};

export const formatDateTime = (value: string | null | undefined): string => {
  if (!value) return '—';
  const data = new Date(value);
  if (Number.isNaN(data.getTime())) return '—';
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
};

/** Valor pronto para `<input type="date">`. */
export const toDateInput = (date: string | null | undefined): string =>
  date ? date.slice(0, 10) : '';

export const hojeInput = (): string => new Date().toISOString().slice(0, 10);

/** `1430` → `14:30`, no formato HHMM que o leiaute do eSocial exige. */
export const formatHora = (hora: string | null | undefined): string => {
  if (!hora) return '—';
  const digits = onlyDigits(hora).padStart(4, '0').slice(0, 4);
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
};

/** `14:30` (input type=time) → `1430`. */
export const toHoraLeiaute = (valor: string): string => onlyDigits(valor).slice(0, 4);

/** `1430` → `14:30` para preencher um `<input type="time">`. */
export const toHoraInput = (hora: string | null | undefined): string => {
  if (!hora) return '';
  const digits = onlyDigits(hora).padStart(4, '0').slice(0, 4);
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
};

export const pluralizar = (quantidade: number, singular: string, plural: string): string =>
  `${quantidade} ${quantidade === 1 ? singular : plural}`;

/**
 * Exibe só o primeiro nome. Se o primeiro tiver até 4 letras e houver segundo nome,
 * mostra os dois (ex.: "Ana Silva", "João Costa").
 */
export const formatNomeExibicao = (nome: string | null | undefined): string => {
  if (!nome) return '';
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '';
  const primeiro = partes[0] ?? '';
  const segundo = partes[1];
  if (primeiro.length <= 4 && segundo) return `${primeiro} ${segundo}`;
  return primeiro;
};
