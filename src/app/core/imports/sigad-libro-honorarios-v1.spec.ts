import { SIGAD_LIBRO_HONORARIOS_V1, HONORARIUM_BOOK_ISSUE_LABELS, groupHonorariumDocuments, duplicatedHonorariumDocuments } from './sigad-libro-honorarios-v1';

describe('sigad-libro-honorarios-v1', () => {
  it('declara las 14 columnas, el código del formato y los tipos', () => {
    expect(SIGAD_LIBRO_HONORARIOS_V1.code).toBe('SIGAD_LIBRO_HONORARIOS_V1');
    expect(Object.keys(SIGAD_LIBRO_HONORARIOS_V1.headers)).toHaveLength(14);
    expect(SIGAD_LIBRO_HONORARIOS_V1.sheetNames).toEqual(['Honorarios']);
    expect(SIGAD_LIBRO_HONORARIOS_V1.documentTypes).toEqual(['TCBHE', 'TCBHT']);
  });

  it('agrupa las líneas por tipo y Número, en el orden del archivo', () => {
    const lines = [
      { excelRow: 2, line: { type: 'TCBHE', number: '1', rut: 'a' } },
      { excelRow: 3, line: { type: 'TCBHE', number: '2', rut: 'a' } },
      { excelRow: 4, line: { type: 'TCBHE', number: '1', rut: 'a' } },
    ];
    const rows = groupHonorariumDocuments(lines);

    expect(rows.map((r) => r.row_number)).toEqual([2, 3]);
    expect((rows[0].columns['lines'] as unknown[]).length).toBe(2);
  });

  it('detecta el mismo documento (tipo, folio y RUT) en dos Números', () => {
    const doc = (number: string) => ({ row_number: 2, columns: { type: 'TCBHE', number, lines: [{ document_number: '525', rut: '11.222.333-4' }] } });

    expect(duplicatedHonorariumDocuments([doc('1'), doc('2')])).toBe(1);
    expect(duplicatedHonorariumDocuments([doc('1')])).toBe(0);
  });

  it('tiene texto para los códigos propios del libro', () => {
    for (const code of ['ISSUER_NOT_FOUND', 'ISSUER_BY_RUT', 'ISSUER_CODE_MISMATCH', 'ISSUER_LINE_INVALID', 'RETENTION_LINE_INVALID', 'SLIP_EXISTS', 'NO_RETENTION', 'RETENTION_RATE_ATYPICAL', 'EMISSION_AFTER_ACCOUNTING', 'TOTALS_MISMATCH']) {
      expect(HONORARIUM_BOOK_ISSUE_LABELS[code]).toBeTruthy();
    }
  });
});
