import { INCOME_BOOK_KIND } from './income-book-import.kind';

describe('INCOME_BOOK_KIND', () => {
  it('es un paso mensual con las confirmaciones del libro de ingresos', () => {
    expect(INCOME_BOOK_KIND.key).toBe('income-book');
    expect(INCOME_BOOK_KIND.periodStep).toBe(true);
    expect(INCOME_BOOK_KIND.periodAnyMonth).toBeUndefined();
    expect(INCOME_BOOK_KIND.bulkVerifyCodes).toEqual(expect.arrayContaining(['AUXILIARY_BY_RUT', 'BANK_CREDIT', 'TREASURY_DUPLICATE']));
    expect(INCOME_BOOK_KIND.issueLabels['BANK_CREDIT']).toBe('Banco al Haber: egreso');
  });

  it('confirma en bloque los egresos con un texto que dice cuántos y qué se da por correcto', () => {
    const confirm = INCOME_BOOK_KIND.bulkVerifyConfirm?.['BANK_CREDIT']?.([{ id: 1 } as never, { id: 2 } as never]);

    expect(confirm?.message).toContain('2 documentos');
    expect(confirm?.message).toContain('egreso');
  });

  it('muestra el tipo de operación y el monto', () => {
    const item = { normalized: { number: '76617', date: '2025-01-03', type: 'TCI', gloss: 'GESTION', header_mismatch: false, lines: [],
      treasury: { type: 'E', net: 160000, payments: [], applications: [] } } } as never;

    expect(INCOME_BOOK_KIND.columns.find((c) => c.header === 'Operación')?.value(item)).toBe('Egreso');
    expect(INCOME_BOOK_KIND.columns.find((c) => c.header === 'Monto')?.value(item)).toContain('160');
  });
});
