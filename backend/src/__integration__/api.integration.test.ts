import {
  carregarApi,
  cnpjFicticio,
  comMascaraCnpj,
  cpfFicticio,
  criarCliente,
  emailFicticio,
  isoDiasAtras,
  SENHA_VALIDA,
} from './apoio.js';

/**
 * Testes de integração da API: cada caso faz chamadas HTTP reais e confere o
 * que ficou gravado no banco pela resposta das rotas de consulta.
 *
 * Cobrem os fluxos centrais: cadastro de empresa e colaborador, autenticação e
 * perfis, isolamento entre empresas, ASO e aptidão, riscos e inventário,
 * acidentes e o ciclo dos eventos do eSocial no simulador.
 */

const api = await carregarApi();
const descrever = api ? describe : describe.skip;

descrever('API EssentiaSST (integração com banco)', () => {
  const http = criarCliente(api?.url ?? '');
  const empresasCriadas: string[] = [];

  interface Contexto {
    empresaId: string;
    cnpj: string;
    admin: string;
    operador: string;
    emailAdmin: string;
  }

  /** Cria uma empresa com um ADMIN e um OPERADOR e devolve os tokens. */
  const novaEmpresa = async (grauRisco = 2): Promise<Contexto> => {
    const cnpj = cnpjFicticio();
    const empresa = await http('POST', '/empresas', {
      corpo: {
        cnpj,
        razaoSocial: 'Empresa Fictícia de Testes Ltda',
        nomeFantasia: 'Fictícia Testes',
        cnae: '4711-3/02',
        grauRisco,
      },
    });
    expect(empresa.status).toBe(201);
    empresasCriadas.push(empresa.corpo.id);

    const emailAdmin = emailFicticio('admin');
    const admin = await http('POST', '/auth/bootstrap', {
      corpo: {
        empresaId: empresa.corpo.id,
        nome: 'Administradora Fictícia',
        email: emailAdmin,
        senha: SENHA_VALIDA,
      },
    });
    expect(admin.status).toBe(201);

    const operador = await http('POST', '/auth/register', {
      token: admin.corpo.token,
      corpo: { nome: 'Operador Fictício', email: emailFicticio('operador'), senha: SENHA_VALIDA },
    });
    expect(operador.status).toBe(201);

    return {
      empresaId: empresa.corpo.id,
      cnpj,
      admin: admin.corpo.token,
      operador: operador.corpo.token,
      emailAdmin,
    };
  };

  const novoColaborador = async (token: string, patch: Record<string, unknown> = {}) => {
    const resposta = await http('POST', '/colaboradores', {
      token,
      corpo: {
        cpf: cpfFicticio(),
        nome: 'Colaborador Fictício da Silva',
        cargo: 'Auxiliar de produção',
        dataNascimento: '1990-05-10',
        dataAdmissao: '2024-01-15',
        ...patch,
      },
    });
    expect(resposta.status).toBe(201);
    return resposta.corpo;
  };

  const novoAso = async (
    token: string,
    colaboradorId: string,
    patch: Record<string, unknown> = {},
  ) => {
    const resposta = await http('POST', '/asos', {
      token,
      corpo: {
        colaboradorId,
        tipoExame: 'PERIODICO',
        dataExame: isoDiasAtras(30),
        resultado: 'APTO',
        medico: 'Dra. Médica Fictícia',
        crm: '12345',
        ...patch,
      },
    });
    expect(resposta.status).toBe(201);
    return resposta.corpo;
  };

  const ACIDENTE = {
    dataAcidente: isoDiasAtras(10),
    horaAcidente: '1430',
    horasTrabalhadasAntes: '0600',
    tipoAcidente: 'TIPICO',
    localAcidente: 'Setor de produção, linha 2',
    parteAtingida: 'MAO',
    agenteCausador: 'MAQUINA',
    tipoLesao: 'CORTE',
    descricao: 'Corte na mão direita ao operar a prensa.',
    dataAtendimento: isoDiasAtras(10),
    horaAtendimento: '1520',
    medico: 'Dr. Médico Fictício',
    crm: '54321',
    ufCrm: 'pb',
  };

  afterAll(async () => {
    await api?.limparEmpresas(empresasCriadas);
    await api?.fechar();
  });

  describe('infraestrutura', () => {
    it('responde a verificação de saúde com o banco conectado', async () => {
      const resposta = await http('GET', '/health');

      expect(resposta.status).toBe(200);
      expect(resposta.corpo).toMatchObject({ status: 'ok', database: true });
    });

    it('devolve 404 em JSON para rota inexistente', async () => {
      const resposta = await http('GET', '/rota-que-nao-existe');

      expect(resposta.status).toBe(404);
      expect(resposta.corpo.error).toBe('NotFound');
      expect(resposta.corpo.message).toContain('/api/rota-que-nao-existe');
    });
  });

  describe('cadastro de empresa', () => {
    it('grava o CNPJ sem máscara e recusa o mesmo CNPJ pela segunda vez', async () => {
      const cnpj = cnpjFicticio();
      const corpo = {
        cnpj: comMascaraCnpj(cnpj),
        razaoSocial: '  Padaria Fictícia Ltda  ',
        nomeFantasia: 'Padaria Fictícia',
        cnae: '1091-1/02',
        grauRisco: 3,
      };

      const criada = await http('POST', '/empresas', { corpo });
      empresasCriadas.push(criada.corpo.id);
      const repetida = await http('POST', '/empresas', { corpo });

      expect(criada.status).toBe(201);
      expect(criada.corpo).toMatchObject({
        cnpj,
        razaoSocial: 'Padaria Fictícia Ltda',
        grauRisco: 3,
      });
      expect(repetida.status).toBe(409);
      expect(repetida.corpo.error).toBe('Conflict');
    });

    it.each([
      ['CNPJ com dígito verificador errado', { cnpj: '11222333000100' }, 'CNPJ inválido'],
      ['grau de risco fora de 1 a 4', { grauRisco: 5 }, 'Grau de risco'],
      ['razão social vazia', { razaoSocial: '   ' }, 'Razão social'],
    ])('recusa %s', async (_caso, patch, trecho) => {
      const resposta = await http('POST', '/empresas', {
        corpo: {
          cnpj: cnpjFicticio(),
          razaoSocial: 'Empresa Fictícia',
          nomeFantasia: 'Fictícia',
          cnae: '4711-3/02',
          grauRisco: 2,
          ...patch,
        },
      });

      expect(resposta.status).toBe(400);
      expect(resposta.corpo.error).toBe('ValidationError');
      expect(resposta.corpo.message).toContain(trecho);
    });

    it('permite ao ADMIN atualizar a própria empresa e nega ao OPERADOR', async () => {
      const ctx = await novaEmpresa();

      const negada = await http('PUT', `/empresas/${ctx.empresaId}`, {
        token: ctx.operador,
        corpo: { nomeFantasia: 'Outro Nome' },
      });
      const atualizada = await http('PUT', `/empresas/${ctx.empresaId}`, {
        token: ctx.admin,
        corpo: { nomeFantasia: 'Nome Novo', grauRisco: 4 },
      });
      const lida = await http('GET', `/empresas/${ctx.empresaId}`, { token: ctx.operador });

      expect(negada.status).toBe(403);
      expect(atualizada.status).toBe(200);
      expect(lida.corpo).toMatchObject({ nomeFantasia: 'Nome Novo', grauRisco: 4, cnpj: ctx.cnpj });
    });

    it('lista apenas a empresa do usuário autenticado', async () => {
      const a = await novaEmpresa();
      await novaEmpresa();

      const lista = await http('GET', '/empresas', { token: a.admin });

      expect(lista.status).toBe(200);
      expect(lista.corpo.map((e: { id: string }) => e.id)).toEqual([a.empresaId]);
    });

    it('remove a empresa e, em cascata, os colaboradores dela', async () => {
      const ctx = await novaEmpresa();
      await novoColaborador(ctx.admin);

      const remocao = await http('DELETE', `/empresas/${ctx.empresaId}`, { token: ctx.admin });
      const login = await http('POST', '/auth/login', {
        corpo: { email: ctx.emailAdmin, senha: SENHA_VALIDA },
      });

      expect(remocao.status).toBe(204);
      // O usuário saiu junto com a empresa: o login deixa de funcionar.
      expect(login.status).toBe(401);
    });
  });

  describe('autenticação e perfis', () => {
    it('bootstrap cria o primeiro ADMIN sem expor o hash e só funciona uma vez', async () => {
      const cnpj = cnpjFicticio();
      const empresa = await http('POST', '/empresas', {
        corpo: {
          cnpj,
          razaoSocial: 'Oficina Fictícia Ltda',
          nomeFantasia: 'Oficina Fictícia',
          cnae: '4520-0/01',
          grauRisco: 3,
        },
      });
      empresasCriadas.push(empresa.corpo.id);
      const dados = {
        empresaId: empresa.corpo.id,
        nome: 'Primeira Administradora',
        email: emailFicticio('primeira'),
        senha: SENHA_VALIDA,
        papel: 'OPERADOR',
      };

      const primeiro = await http('POST', '/auth/bootstrap', { corpo: dados });
      const segundo = await http('POST', '/auth/bootstrap', {
        corpo: { ...dados, email: emailFicticio('segunda') },
      });

      expect(primeiro.status).toBe(201);
      // O papel pedido no corpo é ignorado: o primeiro usuário é sempre ADMIN.
      expect(primeiro.corpo.usuario).toMatchObject({ papel: 'ADMIN', empresaId: empresa.corpo.id });
      expect(primeiro.corpo.usuario).not.toHaveProperty('senhaHash');
      expect(primeiro.corpo.usuario).not.toHaveProperty('senha');
      expect(typeof primeiro.corpo.token).toBe('string');
      expect(segundo.status).toBe(409);
    });

    it('login devolve token utilizável em /auth/me', async () => {
      const ctx = await novaEmpresa();

      const login = await http('POST', '/auth/login', {
        corpo: { email: ctx.emailAdmin.toUpperCase(), senha: SENHA_VALIDA },
      });
      const eu = await http('GET', '/auth/me', { token: login.corpo.token });

      expect(login.status).toBe(200);
      expect(eu.status).toBe(200);
      expect(eu.corpo).toMatchObject({
        email: ctx.emailAdmin,
        papel: 'ADMIN',
        empresaId: ctx.empresaId,
      });
    });

    it('usa a mesma mensagem para senha errada e para e-mail desconhecido', async () => {
      const ctx = await novaEmpresa();

      const senhaErrada = await http('POST', '/auth/login', {
        corpo: { email: ctx.emailAdmin, senha: 'Errada@2026' },
      });
      const desconhecido = await http('POST', '/auth/login', {
        corpo: { email: emailFicticio('ninguem'), senha: SENHA_VALIDA },
      });

      expect(senhaErrada.status).toBe(401);
      expect(desconhecido.status).toBe(401);
      expect(senhaErrada.corpo.message).toBe(desconhecido.corpo.message);
    });

    it('recusa chamadas sem token, com token malformado e com esquema errado', async () => {
      const semToken = await http('GET', '/colaboradores');
      const tokenRuim = await http('GET', '/colaboradores', { token: 'isto.nao.e-um-jwt' });
      const esquemaErrado = await fetch(`${api?.url}/colaboradores`, {
        headers: { Authorization: 'Basic abc' },
      });

      expect(semToken.status).toBe(401);
      expect(tokenRuim.status).toBe(401);
      expect(esquemaErrado.status).toBe(401);
    });

    it('registro pelo ADMIN ignora o empresaId do corpo e cria OPERADOR por padrão', async () => {
      const a = await novaEmpresa();
      const b = await novaEmpresa();

      const novo = await http('POST', '/auth/register', {
        token: a.admin,
        corpo: {
          empresaId: b.empresaId,
          nome: 'Operadora Fictícia',
          email: emailFicticio('op'),
          senha: SENHA_VALIDA,
        },
      });

      expect(novo.status).toBe(201);
      expect(novo.corpo.usuario).toMatchObject({ empresaId: a.empresaId, papel: 'OPERADOR' });
    });

    it('OPERADOR não registra usuários', async () => {
      const ctx = await novaEmpresa();

      const resposta = await http('POST', '/auth/register', {
        token: ctx.operador,
        corpo: { nome: 'Intruso', email: emailFicticio('intruso'), senha: SENHA_VALIDA },
      });

      expect(resposta.status).toBe(403);
    });

    it.each([
      ['curta', 'Ab@1'],
      ['sem maiúscula', 'teste@2026'],
      ['sem caractere especial', 'Teste20266'],
    ])('recusa senha %s no registro', async (_caso, senha) => {
      const ctx = await novaEmpresa();

      const resposta = await http('POST', '/auth/register', {
        token: ctx.admin,
        corpo: { nome: 'Fulana Fictícia', email: emailFicticio('fraca'), senha },
      });

      expect(resposta.status).toBe(400);
      expect(resposta.corpo.message).toContain('8 caracteres');
    });

    it('recusa e-mail repetido, mesmo em outra empresa', async () => {
      const a = await novaEmpresa();
      const b = await novaEmpresa();

      const resposta = await http('POST', '/auth/register', {
        token: b.admin,
        corpo: { nome: 'Cópia', email: a.emailAdmin, senha: SENHA_VALIDA },
      });

      expect(resposta.status).toBe(409);
    });
  });

  describe('colaboradores e isolamento entre empresas', () => {
    it('cadastra, consulta, atualiza e remove um colaborador', async () => {
      const ctx = await novaEmpresa();
      const cpf = cpfFicticio();

      const criado = await http('POST', '/colaboradores', {
        token: ctx.operador,
        corpo: {
          cpf: cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4'),
          nome: '  Maria Fictícia  ',
          cargo: 'Balconista',
          dataNascimento: '1988-03-20',
          dataAdmissao: '2025-02-01',
        },
      });
      const atualizado = await http('PUT', `/colaboradores/${criado.corpo.id}`, {
        token: ctx.operador,
        corpo: { cargo: 'Gerente de loja' },
      });
      const operadorRemove = await http('DELETE', `/colaboradores/${criado.corpo.id}`, {
        token: ctx.operador,
      });
      const adminRemove = await http('DELETE', `/colaboradores/${criado.corpo.id}`, {
        token: ctx.admin,
      });
      const depois = await http('GET', `/colaboradores/${criado.corpo.id}`, { token: ctx.admin });

      expect(criado.status).toBe(201);
      expect(criado.corpo).toMatchObject({ cpf, nome: 'Maria Fictícia', empresaId: ctx.empresaId });
      expect(atualizado.corpo.cargo).toBe('Gerente de loja');
      expect(operadorRemove.status).toBe(403);
      expect(adminRemove.status).toBe(204);
      expect(depois.status).toBe(404);
    });

    it('recusa CPF repetido na mesma empresa e aceita o mesmo CPF em outra', async () => {
      const a = await novaEmpresa();
      const b = await novaEmpresa();
      const cpf = cpfFicticio();
      await novoColaborador(a.admin, { cpf });

      const repetido = await http('POST', '/colaboradores', {
        token: a.admin,
        corpo: {
          cpf,
          nome: 'Outro Fictício',
          cargo: 'Auxiliar',
          dataNascimento: '1991-01-01',
          dataAdmissao: '2025-01-01',
        },
      });
      const emOutraEmpresa = await novoColaborador(b.admin, { cpf });

      expect(repetido.status).toBe(409);
      expect(emOutraEmpresa.empresaId).toBe(b.empresaId);
    });

    it('recusa CPF inválido e data em formato inválido', async () => {
      const ctx = await novaEmpresa();
      const base = {
        cpf: cpfFicticio(),
        nome: 'Fulano Fictício',
        cargo: 'Auxiliar',
        dataNascimento: '1991-01-01',
        dataAdmissao: '2025-01-01',
      };

      const cpfRuim = await http('POST', '/colaboradores', {
        token: ctx.admin,
        corpo: { ...base, cpf: '12345678900' },
      });
      const dataRuim = await http('POST', '/colaboradores', {
        token: ctx.admin,
        corpo: { ...base, dataAdmissao: 'ontem' },
      });

      expect(cpfRuim.status).toBe(400);
      expect(cpfRuim.corpo.message).toContain('CPF inválido');
      expect(dataRuim.status).toBe(400);
      expect(dataRuim.corpo.message).toContain('dataAdmissao');
    });

    it('não deixa uma empresa ver, alterar ou remover dados de outra', async () => {
      const a = await novaEmpresa();
      const b = await novaEmpresa();
      const deA = await novoColaborador(a.admin);
      const asoDeA = await novoAso(a.admin, deA.id);
      const riscoDeA = (
        await http('POST', '/riscos', {
          token: a.admin,
          corpo: { descricao: 'Ruído contínuo', tipo: 'FISICO', severidade: 3, probabilidade: 3 },
        })
      ).corpo;

      const respostas = await Promise.all([
        http('GET', `/colaboradores/${deA.id}`, { token: b.admin }),
        http('PUT', `/colaboradores/${deA.id}`, { token: b.admin, corpo: { cargo: 'X' } }),
        http('DELETE', `/colaboradores/${deA.id}`, { token: b.admin }),
        http('GET', `/colaboradores/${deA.id}/aptidao`, { token: b.admin }),
        http('GET', `/asos/${asoDeA.id}`, { token: b.admin }),
        http('DELETE', `/asos/${asoDeA.id}`, { token: b.admin }),
        http('GET', `/riscos/${riscoDeA.id}`, { token: b.admin }),
        http('GET', `/empresas/${a.empresaId}`, { token: b.admin }),
        http('POST', '/asos', {
          token: b.admin,
          corpo: {
            colaboradorId: deA.id,
            tipoExame: 'PERIODICO',
            dataExame: isoDiasAtras(5),
            resultado: 'APTO',
            medico: 'Dr. Fictício',
            crm: '1',
          },
        }),
        http('POST', '/eventos-esocial/aso', { token: b.admin, corpo: { asoId: asoDeA.id } }),
      ]);
      const listaDeB = await http('GET', '/colaboradores', { token: b.admin });
      const aindaExiste = await http('GET', `/colaboradores/${deA.id}`, { token: a.admin });

      expect(respostas.map((r) => r.status)).toEqual(Array(respostas.length).fill(404));
      expect(listaDeB.corpo).toEqual([]);
      expect(aindaExiste.status).toBe(200);
      expect(aindaExiste.corpo.cargo).toBe(deA.cargo);
    });
  });

  describe('ASO e aptidão', () => {
    it('acompanha a situação do colaborador conforme os ASO registrados', async () => {
      const ctx = await novaEmpresa(2);
      const colaborador = await novoColaborador(ctx.admin, { dataNascimento: '1995-06-01' });

      const semAso = await http('GET', `/colaboradores/${colaborador.id}/aptidao`, {
        token: ctx.admin,
      });
      await novoAso(ctx.admin, colaborador.id, { dataExame: isoDiasAtras(60) });
      const apto = await http('GET', `/colaboradores/${colaborador.id}/aptidao`, {
        token: ctx.admin,
      });
      await novoAso(ctx.admin, colaborador.id, { dataExame: isoDiasAtras(5), resultado: 'INAPTO' });
      const inapto = await http('GET', `/colaboradores/${colaborador.id}/aptidao`, {
        token: ctx.admin,
      });

      expect(semAso.corpo).toMatchObject({ situacao: 'SEM_ASO', apto: false });
      // Grau de risco 2 e colaborador entre 18 e 45 anos: periódico a cada 24 meses.
      expect(apto.corpo).toMatchObject({ situacao: 'APTO', apto: true, periodicidadeMeses: 24 });
      expect(apto.corpo.diasParaVencimento).toBeGreaterThan(600);
      expect(inapto.corpo).toMatchObject({ situacao: 'INAPTO', apto: false });
    });

    it('marca como vencido o ASO mais antigo que a periodicidade', async () => {
      const ctx = await novaEmpresa(4);
      const colaborador = await novoColaborador(ctx.admin, { dataAdmissao: '2020-01-10' });
      await novoAso(ctx.admin, colaborador.id, { dataExame: isoDiasAtras(400) });

      const aptidao = await http('GET', `/colaboradores/${colaborador.id}/aptidao`, {
        token: ctx.admin,
      });

      // Grau de risco 4: periódico anual, então 400 dias já passaram do prazo.
      expect(aptidao.corpo).toMatchObject({
        situacao: 'VENCIDO',
        apto: false,
        periodicidadeMeses: 12,
      });
      expect(aptidao.corpo.diasParaVencimento).toBeLessThan(0);
    });

    it('recusa exame no futuro, tipo desconhecido e periódico anterior à admissão', async () => {
      const ctx = await novaEmpresa();
      const colaborador = await novoColaborador(ctx.admin, { dataAdmissao: isoDiasAtras(100) });
      const base = {
        colaboradorId: colaborador.id,
        tipoExame: 'PERIODICO',
        dataExame: isoDiasAtras(10),
        resultado: 'APTO',
        medico: 'Dra. Fictícia',
        crm: '999',
      };

      const futuro = await http('POST', '/asos', {
        token: ctx.admin,
        corpo: { ...base, dataExame: isoDiasAtras(-3) },
      });
      const tipo = await http('POST', '/asos', {
        token: ctx.admin,
        corpo: { ...base, tipoExame: 'ANUAL' },
      });
      const antesDaAdmissao = await http('POST', '/asos', {
        token: ctx.admin,
        corpo: { ...base, dataExame: isoDiasAtras(200) },
      });
      const admissional = await http('POST', '/asos', {
        token: ctx.admin,
        corpo: { ...base, tipoExame: 'ADMISSIONAL', dataExame: isoDiasAtras(200) },
      });

      expect(futuro.status).toBe(400);
      expect(futuro.corpo.message).toContain('futuro');
      expect(tipo.status).toBe(400);
      expect(antesDaAdmissao.status).toBe(400);
      expect(antesDaAdmissao.corpo.message).toContain('admissional');
      expect(admissional.status).toBe(201);
    });

    it('lista por colaborador, atualiza e remove ASO respeitando o perfil', async () => {
      const ctx = await novaEmpresa();
      const um = await novoColaborador(ctx.admin);
      const outro = await novoColaborador(ctx.admin);
      const asoUm = await novoAso(ctx.admin, um.id);
      await novoAso(ctx.admin, outro.id);

      const todos = await http('GET', '/asos', { token: ctx.operador });
      const soDoUm = await http('GET', `/asos?colaboradorId=${um.id}`, { token: ctx.operador });
      const atualizado = await http('PUT', `/asos/${asoUm.id}`, {
        token: ctx.operador,
        corpo: { resultado: 'APTO_COM_RESTRICOES' },
      });
      const vazio = await http('PUT', `/asos/${asoUm.id}`, { token: ctx.operador, corpo: {} });
      const operadorRemove = await http('DELETE', `/asos/${asoUm.id}`, { token: ctx.operador });
      const adminRemove = await http('DELETE', `/asos/${asoUm.id}`, { token: ctx.admin });

      expect(todos.corpo).toHaveLength(2);
      expect(soDoUm.corpo.map((a: { id: string }) => a.id)).toEqual([asoUm.id]);
      expect(atualizado.corpo.resultado).toBe('APTO_COM_RESTRICOES');
      expect(vazio.status).toBe(400);
      expect(operadorRemove.status).toBe(403);
      expect(adminRemove.status).toBe(204);
    });
  });

  describe('riscos e inventário', () => {
    it('gera o inventário ordenado pelo nível de risco, em JSON e em HTML', async () => {
      const ctx = await novaEmpresa();
      const criar = (descricao: string, tipo: string, severidade: number, probabilidade: number) =>
        http('POST', '/riscos', {
          token: ctx.operador,
          corpo: { descricao, tipo, severidade, probabilidade },
        });
      await criar('Postura inadequada no caixa', 'ERGONOMICO', 2, 2);
      await criar('Prensa sem proteção', 'ACIDENTE', 5, 4);
      await criar('Ruído do compressor', 'FISICO', 3, 3);

      const json = await http('GET', '/relatorios/pgr?formato=json', { token: ctx.operador });
      const html = await http('GET', '/relatorios/pgr', { token: ctx.operador });
      const invalido = await http('GET', '/relatorios/pgr?formato=pdf', { token: ctx.operador });

      expect(json.status).toBe(200);
      expect(json.corpo.empresa.cnpj).toBe(ctx.cnpj);
      expect(json.corpo.itens.map((i: { nivelRisco: number }) => i.nivelRisco)).toEqual([20, 9, 4]);
      expect(json.corpo.itens.map((i: { classificacao: string }) => i.classificacao)).toEqual([
        'CRITICO',
        'MODERADO',
        'BAIXO',
      ]);
      expect(json.corpo.resumo).toMatchObject({ totalRiscos: 3, maiorNivel: 20 });
      expect(html.tipo).toContain('text/html');
      expect(html.texto).toContain('Prensa sem proteção');
      expect(invalido.status).toBe(400);
    });

    it('valida a escala de 1 a 5 e o tipo do risco', async () => {
      const ctx = await novaEmpresa();
      const base = { descricao: 'Poeira', tipo: 'QUIMICO', severidade: 2, probabilidade: 2 };

      const severidade = await http('POST', '/riscos', {
        token: ctx.admin,
        corpo: { ...base, severidade: 6 },
      });
      const probabilidade = await http('POST', '/riscos', {
        token: ctx.admin,
        corpo: { ...base, probabilidade: 0 },
      });
      const tipo = await http('POST', '/riscos', {
        token: ctx.admin,
        corpo: { ...base, tipo: 'PSICOSSOCIAL' },
      });

      expect(severidade.status).toBe(400);
      expect(severidade.corpo.message).toContain('Severidade');
      expect(probabilidade.status).toBe(400);
      expect(tipo.status).toBe(400);
    });

    it('atualiza e remove risco respeitando o perfil', async () => {
      const ctx = await novaEmpresa();
      const risco = (
        await http('POST', '/riscos', {
          token: ctx.admin,
          corpo: { descricao: 'Piso molhado', tipo: 'ACIDENTE', severidade: 2, probabilidade: 3 },
        })
      ).corpo;

      const atualizado = await http('PUT', `/riscos/${risco.id}`, {
        token: ctx.operador,
        corpo: { probabilidade: 5 },
      });
      const operadorRemove = await http('DELETE', `/riscos/${risco.id}`, { token: ctx.operador });
      const adminRemove = await http('DELETE', `/riscos/${risco.id}`, { token: ctx.admin });
      const lista = await http('GET', '/riscos', { token: ctx.admin });

      expect(atualizado.corpo).toMatchObject({ probabilidade: 5, severidade: 2 });
      expect(operadorRemove.status).toBe(403);
      expect(adminRemove.status).toBe(204);
      expect(lista.corpo).toEqual([]);
    });
  });

  describe('acidentes', () => {
    it('registra o acidente com os padrões da CAT e permite consultar e atualizar', async () => {
      const ctx = await novaEmpresa();
      const colaborador = await novoColaborador(ctx.admin);

      const criado = await http('POST', '/acidentes', {
        token: ctx.operador,
        corpo: { ...ACIDENTE, colaboradorId: colaborador.id, cid: 's61.0' },
      });
      const lista = await http('GET', `/acidentes?colaboradorId=${colaborador.id}`, {
        token: ctx.operador,
      });
      const atualizado = await http('PUT', `/acidentes/${criado.corpo.id}`, {
        token: ctx.operador,
        corpo: { houveAfastamento: true, duracaoTratamentoDias: 7 },
      });
      const lido = await http('GET', `/acidentes/${criado.corpo.id}`, { token: ctx.operador });

      expect(criado.status).toBe(201);
      expect(criado.corpo).toMatchObject({
        tipoCat: 'INICIAL',
        obito: false,
        ufCrm: 'PB',
        cid: 'S61.0',
        houveAfastamento: false,
      });
      expect(lista.corpo).toHaveLength(1);
      expect(atualizado.status).toBe(200);
      expect(lido.corpo).toMatchObject({ houveAfastamento: true, duracaoTratamentoDias: 7 });
    });

    it('recusa atendimento anterior ao acidente, óbito sem data e acidente antes da admissão', async () => {
      const ctx = await novaEmpresa();
      const colaborador = await novoColaborador(ctx.admin, { dataAdmissao: isoDiasAtras(50) });
      const base = { ...ACIDENTE, colaboradorId: colaborador.id };

      const atendimento = await http('POST', '/acidentes', {
        token: ctx.admin,
        corpo: { ...base, dataAtendimento: isoDiasAtras(12) },
      });
      const obito = await http('POST', '/acidentes', {
        token: ctx.admin,
        corpo: { ...base, obito: true },
      });
      const antes = await http('POST', '/acidentes', {
        token: ctx.admin,
        corpo: { ...base, dataAcidente: isoDiasAtras(80), dataAtendimento: isoDiasAtras(80) },
      });
      const hora = await http('POST', '/acidentes', {
        token: ctx.admin,
        corpo: { ...base, horaAcidente: '25:00' },
      });

      expect(atendimento.status).toBe(400);
      expect(atendimento.corpo.message).toContain('atendimento');
      expect(obito.status).toBe(400);
      expect(obito.corpo.message).toContain('óbito');
      expect(antes.status).toBe(400);
      expect(antes.corpo.message).toContain('admissão');
      expect(hora.status).toBe(400);
    });

    it('classifica como comunicação de óbito quando há óbito e só o ADMIN remove', async () => {
      const ctx = await novaEmpresa();
      const colaborador = await novoColaborador(ctx.admin);

      const criado = await http('POST', '/acidentes', {
        token: ctx.admin,
        corpo: {
          ...ACIDENTE,
          colaboradorId: colaborador.id,
          obito: true,
          dataObito: isoDiasAtras(9),
        },
      });
      const operadorRemove = await http('DELETE', `/acidentes/${criado.corpo.id}`, {
        token: ctx.operador,
      });
      const adminRemove = await http('DELETE', `/acidentes/${criado.corpo.id}`, {
        token: ctx.admin,
      });

      expect(criado.corpo).toMatchObject({ obito: true, tipoCat: 'COMUNICACAO_OBITO' });
      expect(operadorRemove.status).toBe(403);
      expect(adminRemove.status).toBe(204);
    });
  });

  describe('eventos do eSocial no simulador', () => {
    it('gera o S-2220 a partir do ASO, envia e registra o aceite com protocolo', async () => {
      const ctx = await novaEmpresa();
      const colaborador = await novoColaborador(ctx.admin);
      const aso = await novoAso(ctx.admin, colaborador.id);

      const gerado = await http('POST', '/eventos-esocial/aso', {
        token: ctx.operador,
        corpo: { asoId: aso.id },
      });
      const xml = await http('GET', `/eventos-esocial/${gerado.corpo.id}/xml`, {
        token: ctx.operador,
      });
      const operadorEnvia = await http('POST', `/eventos-esocial/${gerado.corpo.id}/enviar`, {
        token: ctx.operador,
      });
      const enviado = await http('POST', `/eventos-esocial/${gerado.corpo.id}/enviar`, {
        token: ctx.admin,
      });
      const deNovo = await http('POST', `/eventos-esocial/${gerado.corpo.id}/enviar`, {
        token: ctx.admin,
      });
      const reenvio = await http('POST', `/eventos-esocial/${gerado.corpo.id}/reenviar`, {
        token: ctx.admin,
      });

      expect(gerado.status).toBe(201);
      expect(gerado.corpo).toMatchObject({
        tipoEvento: 'S_2220',
        status: 'PENDENTE',
        ambiente: 'PRODUCAO_RESTRITA',
        asoId: aso.id,
        tentativas: 0,
        protocolo: null,
      });
      expect(xml.tipo).toContain('application/xml');
      expect(xml.texto).toContain('<evtMonit');
      expect(xml.texto).toContain(`<cpfTrab>${colaborador.cpf}</cpfTrab>`);
      expect(xml.texto).toContain(`<nrInsc>${ctx.cnpj.slice(0, 8)}`);
      expect(operadorEnvia.status).toBe(403);
      expect(enviado.status).toBe(200);
      expect(enviado.corpo).toMatchObject({ status: 'ACEITO', tentativas: 1, mensagemErro: null });
      expect(enviado.corpo.protocolo).toMatch(/^1\.2\.\d{8}\./);
      expect(enviado.corpo.dataEnvio).not.toBeNull();
      // Evento aceito é final: não pode ser enviado nem reenviado.
      expect(deNovo.status).toBe(409);
      expect(reenvio.status).toBe(409);
    });

    it('gera o S-2240 a partir de um risco e de um colaborador exposto', async () => {
      const ctx = await novaEmpresa();
      const colaborador = await novoColaborador(ctx.admin);
      const risco = (
        await http('POST', '/riscos', {
          token: ctx.admin,
          corpo: {
            descricao: 'Ruído acima de 85 dB',
            tipo: 'FISICO',
            severidade: 3,
            probabilidade: 4,
          },
        })
      ).corpo;

      const semColaborador = await http('POST', '/eventos-esocial/risco', {
        token: ctx.admin,
        corpo: { riscoId: risco.id },
      });
      const gerado = await http('POST', '/eventos-esocial/risco', {
        token: ctx.admin,
        corpo: { riscoId: risco.id, colaboradorId: colaborador.id },
      });
      const lido = await http('GET', `/eventos-esocial/${gerado.corpo.id}`, { token: ctx.admin });

      expect(semColaborador.status).toBe(400);
      expect(gerado.status).toBe(201);
      expect(gerado.corpo).toMatchObject({
        tipoEvento: 'S_2240',
        riscoId: risco.id,
        colaboradorId: colaborador.id,
      });
      expect(lido.corpo.payloadXml).toContain('<evtExpRisco');
      expect(lido.corpo.payloadXml).toContain('Ruído acima de 85 dB');
    });

    it('gera o S-2210 a partir de um acidente e lista os eventos da empresa', async () => {
      const ctx = await novaEmpresa();
      const colaborador = await novoColaborador(ctx.admin);
      const acidente = (
        await http('POST', '/acidentes', {
          token: ctx.admin,
          corpo: { ...ACIDENTE, colaboradorId: colaborador.id },
        })
      ).corpo;

      const semId = await http('POST', '/eventos-esocial/acidente', {
        token: ctx.admin,
        corpo: {},
      });
      const gerado = await http('POST', '/eventos-esocial/acidente', {
        token: ctx.admin,
        corpo: { acidenteId: acidente.id },
      });
      const enviado = await http('POST', `/eventos-esocial/${gerado.corpo.id}/enviar`, {
        token: ctx.admin,
      });
      const lista = await http('GET', '/eventos-esocial', { token: ctx.operador });

      expect(semId.status).toBe(400);
      expect(gerado.corpo).toMatchObject({ tipoEvento: 'S_2210', acidenteId: acidente.id });
      expect(gerado.corpo.payloadXml).toContain('<evtCAT');
      expect(enviado.corpo.status).toBe('ACEITO');
      expect(lista.corpo.map((e: { id: string }) => e.id)).toEqual([gerado.corpo.id]);
    });

    it('só o ADMIN exclui evento, e o evento de outra empresa não é encontrado', async () => {
      const a = await novaEmpresa();
      const b = await novaEmpresa();
      const colaborador = await novoColaborador(a.admin);
      const aso = await novoAso(a.admin, colaborador.id);
      const evento = (
        await http('POST', '/eventos-esocial/aso', { token: a.admin, corpo: { asoId: aso.id } })
      ).corpo;

      const deOutraEmpresa = await Promise.all([
        http('GET', `/eventos-esocial/${evento.id}`, { token: b.admin }),
        http('GET', `/eventos-esocial/${evento.id}/xml`, { token: b.admin }),
        http('POST', `/eventos-esocial/${evento.id}/enviar`, { token: b.admin }),
        http('DELETE', `/eventos-esocial/${evento.id}`, { token: b.admin }),
      ]);
      const operadorExclui = await http('DELETE', `/eventos-esocial/${evento.id}`, {
        token: a.operador,
      });
      const adminExclui = await http('DELETE', `/eventos-esocial/${evento.id}`, { token: a.admin });
      const depois = await http('GET', '/eventos-esocial', { token: a.admin });

      expect(deOutraEmpresa.map((r) => r.status)).toEqual([404, 404, 404, 404]);
      expect(operadorExclui.status).toBe(403);
      expect(adminExclui.status).toBe(204);
      expect(depois.corpo).toEqual([]);
    });

    it('mantém o evento quando o ASO de origem é removido, sem o vínculo', async () => {
      const ctx = await novaEmpresa();
      const colaborador = await novoColaborador(ctx.admin);
      const aso = await novoAso(ctx.admin, colaborador.id);
      const evento = (
        await http('POST', '/eventos-esocial/aso', { token: ctx.admin, corpo: { asoId: aso.id } })
      ).corpo;

      await http('DELETE', `/asos/${aso.id}`, { token: ctx.admin });
      const lido = await http('GET', `/eventos-esocial/${evento.id}`, { token: ctx.admin });

      expect(lido.status).toBe(200);
      expect(lido.corpo.asoId).toBeNull();
      expect(lido.corpo.payloadXml).toContain('<evtMonit');
    });
  });
});
