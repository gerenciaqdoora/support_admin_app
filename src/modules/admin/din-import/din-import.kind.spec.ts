import { DIN_IMPORT_KIND } from './din-import.kind';
import { DIN_ISSUE_LABELS, SIGAD_DIN_V1 } from '@core/imports/sigad-din-v1';

describe('DIN_IMPORT_KIND', () => {
  it('es mensual, exige el archivo de ítems y etiqueta todos sus códigos', () => {
    expect(DIN_IMPORT_KIND.key).toBe('din');
    expect(DIN_IMPORT_KIND.periodStep).toBe(true);
    expect(DIN_IMPORT_KIND.companionFile?.accept).toBe('.xls,.xlsx');
    expect(DIN_IMPORT_KIND.bulkVerifyCodes).toEqual(['STORAGE_WITHOUT_CODE', 'CLARIFICATION']);
    expect(Object.keys(DIN_ISSUE_LABELS)).toHaveLength(13);
    expect(Object.keys(SIGAD_DIN_V1.items)).toContain('partida');
  });
});
