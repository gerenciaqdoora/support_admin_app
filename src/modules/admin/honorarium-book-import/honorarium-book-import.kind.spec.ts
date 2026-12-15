import { HONORARIUM_BOOK_KIND } from './honorarium-book-import.kind';

describe('HONORARIUM_BOOK_KIND', () => {
  it('es un paso mensual sin archivo acompañante y con las confirmaciones del libro', () => {
    expect(HONORARIUM_BOOK_KIND.key).toBe('honorarium-book');
    expect(HONORARIUM_BOOK_KIND.periodStep).toBe(true);
    expect(HONORARIUM_BOOK_KIND.companionFile).toBeUndefined();
    expect(HONORARIUM_BOOK_KIND.bulkVerifyCodes).toEqual(expect.arrayContaining(['ISSUER_BY_RUT', 'ISSUER_CODE_MISMATCH', 'NO_RETENTION', 'RETENTION_RATE_ATYPICAL']));
    expect(HONORARIUM_BOOK_KIND.bulkVerifyCodes).not.toContain('EMISSION_ASSUMED');
    expect(HONORARIUM_BOOK_KIND.issueLabels?.['NO_RETENTION']).toBe('Sin retención: confirmar');
  });

  it('confirma en bloque con un texto que dice qué se da por correcto', () => {
    const confirm = HONORARIUM_BOOK_KIND.bulkVerifyConfirm?.['NO_RETENTION']?.([{ id: 1 } as never, { id: 2 } as never]);

    expect(confirm?.message).toContain('2 documentos');
  });

  it('muestra la emisión editable y los totales de la boleta', () => {
    const item = { normalized: { type: 'TCBHE', number: '1', document_number: '525', date: '2025-01-10', lines: [], slip: { issuer_name: 'X', gross: 58480, retention: 8480, net: 50000, rete_rate: 14.5, emission_date: '2025-01-10', emission_source: 'assumed' } } } as never;
    const header = HONORARIUM_BOOK_KIND.columns.map((c) => c.header);

    expect(header).toEqual(expect.arrayContaining(['Fecha', 'Emisión', 'Folio', 'Prestador', 'Bruto', 'Retención', 'Líquido']));
    expect(HONORARIUM_BOOK_KIND.columns.find((c) => c.header === 'Líquido')?.value(item)).toContain('50');
  });
});
