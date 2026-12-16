import { EGRESS_BOOK_KIND } from './egress-book-import.kind';

describe('EGRESS_BOOK_KIND', () => {
  it('es un paso mensual con las confirmaciones del libro de egresos', () => {
    expect(EGRESS_BOOK_KIND.key).toBe('egress-book');
    expect(EGRESS_BOOK_KIND.periodStep).toBe(true);
    expect(EGRESS_BOOK_KIND.formatLabel).toContain('SIGAD_LIBRO_EGRESOS_V1');
    expect(EGRESS_BOOK_KIND.bulkVerifyCodes).toEqual(expect.arrayContaining(['AUXILIARY_BY_RUT', 'BANK_DEBIT', 'TREASURY_DUPLICATE']));
    expect(EGRESS_BOOK_KIND.bulkVerifyCodes).not.toContain('BANK_CREDIT');
    expect(EGRESS_BOOK_KIND.issueLabels['BANK_DEBIT']).toBe('Banco al Debe: ingreso');
  });

  it('confirma en bloque los ingresos dentro del libro de egresos diciendo cuántos', () => {
    const confirm = EGRESS_BOOK_KIND.bulkVerifyConfirm?.['BANK_DEBIT']?.([{ id: 1 } as never, { id: 2 } as never, { id: 3 } as never]);

    expect(confirm?.message).toContain('3 documentos');
    expect(confirm?.message).toContain('ingreso');
  });

  it('muestra el egreso y su monto', () => {
    const item = { normalized: { number: '150001', date: '2025-01-02', type: 'TCE', gloss: 'PAGO', header_mismatch: false, lines: [],
      treasury: { type: 'E', net: 1000, payments: [], applications: [{ index: 0, flow: 'DESEMBOLSO', side: null, amount: 1000 }] } } } as never;

    expect(EGRESS_BOOK_KIND.columns.find((c) => c.header === 'Operación')?.value(item)).toBe('Egreso');
    expect(EGRESS_BOOK_KIND.columns.find((c) => c.header === 'Monto')?.value(item)).toContain('1');
  });
});
