import { ImportItem } from '@core/imports/import-kind';
import { PURCHASE_BOOK_KIND } from './purchase-book-import.kind';

const item = {
  id: 1, row_number: 2, status: 'ready',
  normalized: {
    number: '2807420', document_number: '3307420', date: '2025-01-21', type: 'TCFCE', gloss: null, header_mismatch: false, provider_rut: '992250003',
    provider_name: 'CHUBB', emission_date: '2025-01-21', emission_source: 'book', values: { exempt: 64545, affected: 0, proportional: 17111, affected_exempt: 0 },
    lines: [{}, {}, {}], totals: { debit: 84907, credit: 84907 },
    purchase: { document_code: '33', document_id: 3, provider_id: 30, provider_name: 'CHUBB DE CHILE S.A.', net: 17111, exempt: 64545, vat: 3251, other_tax: 0,
      expense: 81656, total: 84907, fixed_asset: false, affected_exempt: false, description: 'X', emission_date: '2024-12-19', emission_source: 'book' },
  },
} as unknown as ImportItem;

describe('PURCHASE_BOOK_KIND', () => {
  it('es un paso por mes estricto, con libro oficial opcional y «Cuentas del libro»', () => {
    expect(PURCHASE_BOOK_KIND.periodStep).toBe(true);
    expect(PURCHASE_BOOK_KIND.periodAnyMonth).toBeFalsy();
    expect(PURCHASE_BOOK_KIND.companionFile?.accept).toBe('.xls,.xlsx');
    expect(PURCHASE_BOOK_KIND.headerActions?.map((a) => a.label)).toEqual(['Cuentas del libro', 'Códigos SIGAD']);
  });

  it('muestra fecha, emisión con su fuente, tipo, folio, Número, proveedor, líneas y total', () => {
    expect(PURCHASE_BOOK_KIND.columns.map((c) => c.value(item))).toEqual(['2025-01-21', '2024-12-19 · Libro SIGAD', 'TCFCE', '3307420', '2807420', 'CHUBB DE CHILE S.A.', '3', '$84.907']);
  });

  it('toda confirmación en bloque tiene su texto propio', () => {
    for (const code of PURCHASE_BOOK_KIND.bulkVerifyCodes ?? []) expect(PURCHASE_BOOK_KIND.bulkVerifyConfirm?.[code], code).toBeDefined();
    expect(PURCHASE_BOOK_KIND.bulkVerifyCodes).toContain('EMISSION_OTHER_MONTH');
  });
});
