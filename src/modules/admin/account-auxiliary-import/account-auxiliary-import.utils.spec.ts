import { candidateKindLabel, detectedLabel, documentLabel, forceBlockLabel, kindPhrase, matchCriterionLabel } from './account-auxiliary-import.utils';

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

  it('describe cómo se detectó el tipo del archivo', () => {
    expect(detectedLabel({ has_rut_column: false, rows_with_rut: 0, rows_total: 12 })).toBe('El archivo no trae columna Rut.');
    expect(detectedLabel({ has_rut_column: true, rows_with_rut: 148, rows_total: 150 })).toBe('Columna Rut presente · 148 de 150 filas con RUT.');
  });

  it('explica por qué no se puede forzar el tipo', () => {
    expect(forceBlockLabel(null, 0)).toBeNull();
    expect(forceBlockLabel('has_associations', 4)).toBe('La cuenta ya tiene 4 auxiliares asociados: no se puede cambiar su tipo.');
    expect(forceBlockLabel('has_associations', 1)).toBe('La cuenta ya tiene 1 auxiliar asociado: no se puede cambiar su tipo.');
    expect(forceBlockLabel('master_requires', 0)).toBe('La cuenta maestra exige un tipo de auxiliar: no se puede forzar otro.');
    expect(forceBlockLabel('own_import_role', 0)).toBe('Esta cuenta pertenece a un rol con su propia importación.');
  });

  it('etiqueta el tipo de una ficha candidata', () => {
    expect(candidateKindLabel('RUT')).toBe('Con RUT');
    expect(candidateKindLabel('CONCEPT')).toBe('Concepto');
  });

  it('el criterio por decisión de Soporte tiene etiqueta', () => {
    expect(matchCriterionLabel('resolution')).toBe('por decisión de Soporte');
  });

  it('redacta el tipo de auxiliar en una frase sin perder las mayúsculas de RUT', () => {
    expect(kindPhrase('RUT')).toBe('con RUT o pasaporte');
    expect(kindPhrase('CONCEPT')).toBe('de concepto (sin RUT)');
  });
});
