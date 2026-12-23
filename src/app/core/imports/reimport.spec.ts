import { reimportText } from './reimport';

describe('reimportText', () => {
  it('explica el cambio de tipo de la cuenta maestra', () => {
    expect(reimportText({ from: 'RUT', to: 'CONCEPT' }))
      .toBe('Se importó con auxiliar con RUT; la cuenta maestra ahora exige auxiliar de concepto (sin RUT): importe de nuevo el archivo.');
  });

  it('sin reimportación no hay texto', () => {
    expect(reimportText(null)).toBe('');
  });
});
