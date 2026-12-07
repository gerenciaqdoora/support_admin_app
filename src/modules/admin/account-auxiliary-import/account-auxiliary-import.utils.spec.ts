import { documentLabel, matchCriterionLabel } from './account-auxiliary-import.utils';

describe('account-auxiliary-import.utils', () => {
  it('etiqueta el tipo de documento', () => {
    expect(documentLabel('03')).toBe('RUT');
    expect(documentLabel('04')).toBe('Pasaporte');
    expect(documentLabel(null)).toBe('Sin documento');
  });

  it('explica con qué criterio se encontró la ficha', () => {
    expect(matchCriterionLabel('code')).toBe('por código SIGAD');
    expect(matchCriterionLabel('document')).toBe('por documento');
    expect(matchCriterionLabel('name')).toBe('por nombre');
    expect(matchCriterionLabel(null)).toBe('');
  });
});
