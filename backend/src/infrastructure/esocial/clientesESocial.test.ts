import type { RequisicaoEnvio } from '../../application/ports/IClienteESocial.js';
import { ClienteESocialSandbox } from './ClienteESocialSandbox.js';
import { ClienteWSeSocialGovBr } from './ClienteWSeSocialGovBr.js';

const requisicao = (xml: string): RequisicaoEnvio => ({
  eventoId: 'evento-1',
  tipoEvento: 'S_2220',
  xml,
  ambiente: 'PRODUCAO_RESTRITA',
});

describe('ClienteESocialSandbox', () => {
  // O simulador registra cada envio no log. Silenciado aqui para não poluir a saída.
  const logOriginal = console.log;

  beforeAll(() => {
    console.log = () => undefined;
  });

  afterAll(() => {
    console.log = logOriginal;
  });

  it('com taxa zero aceita e devolve protocolo', async () => {
    const resposta = await new ClienteESocialSandbox(0).enviarEvento(requisicao('<a/>'));

    expect(resposta.aceito).toBe(true);
    expect(resposta.protocolo).toMatch(/^1\.2\.\d{8}\.[0-9a-f]{15}$/);
    expect(resposta.mensagemErro).toBeUndefined();
  });

  it('com taxa acima de 1 rejeita qualquer XML, com código e mensagem', async () => {
    // O sorteio vai de 0 a 1 inclusive, então só uma taxa maior que 1 rejeita tudo.
    const resposta = await new ClienteESocialSandbox(1.01).enviarEvento(requisicao('<a/>'));

    expect(resposta).toEqual({
      aceito: false,
      codigoErro: '301',
      mensagemErro: expect.stringContaining('simulado'),
    });
  });

  it('é determinístico: o mesmo XML tem sempre o mesmo resultado', async () => {
    const cliente = new ClienteESocialSandbox(0.5);
    const xmls = Array.from({ length: 40 }, (_, i) => `<evento n="${i}"/>`);

    const primeira = await Promise.all(xmls.map((xml) => cliente.enviarEvento(requisicao(xml))));
    const segunda = await Promise.all(xmls.map((xml) => cliente.enviarEvento(requisicao(xml))));

    expect(segunda.map((r) => r.aceito)).toEqual(primeira.map((r) => r.aceito));
    // Com taxa de 50% e 40 XML diferentes, os dois resultados aparecem.
    expect(new Set(primeira.map((r) => r.aceito)).size).toBe(2);
  });

  it('muda de resultado quando o XML muda, o que permite corrigir e reenviar', async () => {
    const cliente = new ClienteESocialSandbox(0.5);
    const resultados = new Map<boolean, string>();
    for (let i = 0; resultados.size < 2 && i < 200; i += 1) {
      const xml = `<evento n="${i}"/>`;
      resultados.set((await cliente.enviarEvento(requisicao(xml))).aceito, xml);
    }

    expect((await cliente.enviarEvento(requisicao(resultados.get(false) ?? ''))).aceito).toBe(
      false,
    );
    expect((await cliente.enviarEvento(requisicao(resultados.get(true) ?? ''))).aceito).toBe(true);
  });
});

describe('ClienteWSeSocialGovBr', () => {
  it('avisa que a transmissão oficial não está implementada e indica o simulador', async () => {
    await expect(new ClienteWSeSocialGovBr().enviarEvento(requisicao('<a/>'))).rejects.toThrow(
      /não implementado.*ICP-Brasil.*ESOCIAL_CLIENTE=sandbox/s,
    );
  });
});
