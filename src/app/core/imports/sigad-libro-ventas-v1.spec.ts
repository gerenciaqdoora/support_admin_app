import { SALE_BOOK_ISSUE_LABELS, SIGAD_LIBRO_VENTAS_V1, groupSaleDocuments } from './sigad-libro-ventas-v1';
import { periodCountsOf, proposedPeriod } from './sigad-libro-v1';

const line = (o: Record<string, string | null> = {}) => ({ date: '2025-01-08', type: 'DE33', number: '57139', account_code: '1101006', ...o });

describe('SIGAD_LIBRO_VENTAS_V1', () => {
  it('es espejo del formato PHP (14 columnas, mismas claves)', () => {
    expect(SIGAD_LIBRO_VENTAS_V1.code).toBe('SIGAD_LIBRO_VENTAS_V1');
    expect(Object.keys(SIGAD_LIBRO_VENTAS_V1.headers)).toEqual(['date', 'type', 'number', 'account_code', 'account_name', 'rut', 'name', 'analysis_code', 'analysis_name', 'cost_center', 'dispatch', 'document_number', 'debit', 'credit']);
    expect(SALE_BOOK_ISSUE_LABELS['CLIENT_BY_RUT']).toBe('Cliente por RUT: confirmar');
  });

  it('agrupa por tipo y folio: el mismo número en dos tipos son dos documentos', () => {
    const rows = groupSaleDocuments([
      { excelRow: 2, line: line() }, { excelRow: 3, line: line({ account_code: '3101001' }) }, { excelRow: 4, line: line({ type: 'DE61' }) },
    ]);
    expect(rows.map((r) => [r.columns['type'], r.columns['number'], (r.columns['lines'] as unknown[]).length])).toEqual([['DE33', '57139', 2], ['DE61', '57139', 1]]);
  });

  it('cuenta documentos por mes de su fecha y propone el más frecuente', () => {
    const rows = groupSaleDocuments([
      { excelRow: 2, line: line({ number: '1', date: '2024-12-30' }) }, { excelRow: 3, line: line({ number: '2' }) }, { excelRow: 4, line: line({ number: '3' }) },
    ]);
    const counts = periodCountsOf(rows);
    expect(counts).toEqual({ '2024-12': 1, '2025-01': 2 });
    expect(proposedPeriod(counts)).toBe('2025-01');
    expect(proposedPeriod({})).toBe('');
  });
});
