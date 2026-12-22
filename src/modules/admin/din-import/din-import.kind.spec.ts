import { chunkRows } from '../consignee-import/consignee-import.utils';
import { DIN_IMPORT_KIND } from './din-import.kind';
import { DIN_ISSUE_LABELS, SIGAD_DIN_V1 } from '@core/imports/sigad-din-v1';

describe('DIN_IMPORT_KIND', () => {
  it('es mensual, exige el archivo de ítems y etiqueta todos sus códigos', () => {
    expect(DIN_IMPORT_KIND.key).toBe('din');
    expect(DIN_IMPORT_KIND.periodStep).toBe(true);
    expect(DIN_IMPORT_KIND.companionFile?.accept).toBe('.xls,.xlsx');
    expect(DIN_IMPORT_KIND.bulkVerifyCodes).toEqual(['STORAGE_WITHOUT_CODE', 'CLARIFICATION', 'CONSIGNEE_WITHOUT_ADDRESS']);
    expect(Object.keys(DIN_ISSUE_LABELS)).toHaveLength(13);
    // Las advertencias de la DIN no son «original → sugerido»: cada código verificable en bloque trae su propio texto.
    expect(Object.keys(DIN_IMPORT_KIND.bulkVerifyConfirm ?? {}).sort()).toEqual([...DIN_IMPORT_KIND.bulkVerifyCodes!].sort());
    expect(Object.keys(SIGAD_DIN_V1.items)).toContain('partida');
  });

  it('envía las DIN en lotes que caben en el límite de la API (100 por lote)', () => {
    const rows = Array.from({ length: 280 }, (_, i) => i);
    const batches = chunkRows(rows, DIN_IMPORT_KIND.batchSize);
    expect(Math.max(...batches.map((b) => b.length))).toBeLessThanOrEqual(100);
    expect(batches.flat()).toHaveLength(280);
  });
});
