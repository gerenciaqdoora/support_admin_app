import { ACCOUNT_AUXILIARY_ISSUE_LABELS } from './cuenta-auxiliares-v1';
import { DESEMBOLSOS_V1 } from './desembolsos-v1';

describe('DESEMBOLSOS_V1', () => {
  it('declara el código del formato, espejo del backend', () => {
    expect(DESEMBOLSOS_V1.code).toBe('DESEMBOLSOS_V1');
  });

  it('traduce el aviso de un concepto ya existente', () => {
    expect(ACCOUNT_AUXILIARY_ISSUE_LABELS['CONCEPT_EXISTS']).toBe('Ya existe: confirme');
  });

  it('etiqueta el aviso de homónimo y ya no existe el código de ficha elegida', () => {
    expect(ACCOUNT_AUXILIARY_ISSUE_LABELS['HOMONYM_CREATED']).toBe('Homónimo: confirme');
    expect(ACCOUNT_AUXILIARY_ISSUE_LABELS['RESOLUTION_INVALID']).toBeUndefined();
  });
});
