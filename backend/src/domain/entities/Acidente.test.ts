import { acidenteA } from '../../application/services/__fixtures__/esocial.js';
import { prazoComunicacaoExpirado, type Acidente } from './Acidente.js';

/**
 * Prazo legal de comunicação do acidente (Lei 8.213/1991, art. 22): até o
 * primeiro dia útil seguinte ao da ocorrência e, em caso de morte, de imediato.
 */
describe('prazoComunicacaoExpirado', () => {
  const acidente: Acidente = {
    ...acidenteA,
    dataAcidente: new Date('2026-03-02T00:00:00.000Z'),
    obito: false,
  };

  it('sem óbito, o prazo vale até o fim do dia seguinte ao acidente', () => {
    expect(prazoComunicacaoExpirado(acidente, new Date('2026-03-02T18:00:00.000Z'))).toBe(false);
    expect(prazoComunicacaoExpirado(acidente, new Date('2026-03-03T23:59:59.000Z'))).toBe(false);
    expect(prazoComunicacaoExpirado(acidente, new Date('2026-03-04T00:00:00.000Z'))).toBe(true);
  });

  it('com óbito, qualquer momento depois do acidente já está fora do prazo', () => {
    const comObito: Acidente = { ...acidente, obito: true };

    expect(prazoComunicacaoExpirado(comObito, new Date('2026-03-02T00:00:00.000Z'))).toBe(false);
    expect(prazoComunicacaoExpirado(comObito, new Date('2026-03-02T00:00:01.000Z'))).toBe(true);
  });
});
