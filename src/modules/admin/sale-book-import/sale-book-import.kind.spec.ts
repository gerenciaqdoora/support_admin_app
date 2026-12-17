import { ImportItem } from '@core/imports/import-kind';
import { SALE_BOOK_KIND } from './sale-book-import.kind';

const item = {
  id: 1, row_number: 2, status: 'ready',
  normalized: { number: '57139', date: '2025-01-08', type: 'DE33', gloss: null, header_mismatch: false, client_rut: '779267601', client_name: 'ISTEC SPA',
    lines: [{}, {}, {}], totals: { debit: 1690, credit: 1690 }, sale: { document_code: '33', document_id: 3, client_id: 30, client_name: 'ISTEC SPA', net: 1000, exempt: 0, vat: 190, total: 1690 } },
} as unknown as ImportItem;

describe('SALE_BOOK_KIND', () => {
  it('es un paso por periodo libre con «Cuentas del libro»', () => {
    expect(SALE_BOOK_KIND.periodStep).toBe(true);
    expect(SALE_BOOK_KIND.periodAnyMonth).toBe(true);
    expect(SALE_BOOK_KIND.headerActions?.map((a) => a.label)).toEqual(['Cuentas del libro', 'Códigos SIGAD']);
  });

  it('muestra fecha, tipo, folio, cliente, líneas y total de la venta', () => {
    expect(SALE_BOOK_KIND.columns.map((c) => c.value(item))).toEqual(['2025-01-08', 'DE33', '57139', 'ISTEC SPA', '3', '$1.690']);
  });

  it('toda confirmación en bloque tiene su texto propio', () => {
    for (const code of SALE_BOOK_KIND.bulkVerifyCodes ?? []) expect(SALE_BOOK_KIND.bulkVerifyConfirm?.[code], code).toBeDefined();
    expect(SALE_BOOK_KIND.bulkVerifyCodes).toContain('CLIENT_BY_RUT');
  });
});
