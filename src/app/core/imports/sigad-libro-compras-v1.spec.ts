import { ParsedSigadRow } from '../models/consignee-import.model';
import { duplicatedDocuments, groupPurchaseDocuments, readOfficialPurchaseBook, withEmissionDates } from './sigad-libro-compras-v1';

const line = (o: Record<string, string | null> = {}) => ({
  date: '2025-01-21', type: 'TCFCE', document_number: '3307420', number: '2807420', account_code: '2101001', rut: '99225000-3', name: 'CHUBB', ...o,
});

describe('sigad-libro-compras-v1', () => {
  it('agrupa las líneas por tipo y Número', () => {
    const rows = groupPurchaseDocuments([
      { excelRow: 2, line: line({ document_number: '0' }) }, { excelRow: 3, line: line() }, { excelRow: 4, line: line({ number: '2850844' }) },
    ]);
    expect(rows.map((r) => [r.row_number, r.columns['number'], (r.columns['lines'] as unknown[]).length])).toEqual([[2, '2807420', 2], [4, '2850844', 1]]);
  });

  it('lee el libro oficial: salta cabeceras, traduce tipos y limpia el RUT', () => {
    const matrix: unknown[][] = [
      ['', '', '', '', '', 'Libro de Compras'],
      ['', 'Fecha', 'N° Docto.', 'Tipo', '  Razón Social', 'R.U.T'],
      ['', '2024-12-19', 3307420, 'F.ELECT.', 'CHUBB DE CHILE S.A.', '99.225.000-3'],
      ['', '2025-01-05', 2162, 'NC.ELECT.', 'OTRO', '76.123.456-0'],
      ['', 'Total', '', '', '', ''],
    ];
    const book = readOfficialPurchaseBook(matrix, (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null));
    expect([...book.entries()]).toEqual([['TCFCE|3307420|992250003', '2024-12-19'], ['TCCCE|2162|761234560', '2025-01-05']]);
  });

  it('propone la emisión del libro y, sin él, la marca como supuesta', () => {
    const rows = groupPurchaseDocuments([{ excelRow: 2, line: line({ document_number: '0' }) }, { excelRow: 3, line: line() }]);
    const withBook = withEmissionDates(rows, new Map([['TCFCE|3307420|992250003', '2024-12-19']]));
    const withoutBook = withEmissionDates(rows, null);
    expect(withBook.found).toBe(1);
    expect(withBook.rows[0].columns).toMatchObject({ emission_date: '2024-12-19', emission_source: 'book' });
    expect(withoutBook.rows[0].columns).toMatchObject({ emission_date: null, emission_source: 'assumed' });
  });

  it('detecta el mismo documento (tipo, folio y proveedor) en dos Números', () => {
    const rows: ParsedSigadRow[] = groupPurchaseDocuments([{ excelRow: 2, line: line() }, { excelRow: 3, line: line({ number: '9' }) }]);
    expect(duplicatedDocuments(rows)).toBe(1);
  });
});
