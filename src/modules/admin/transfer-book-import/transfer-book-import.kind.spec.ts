import { ImportItem } from '@core/imports/import-kind';
import { TransferBookItem } from '@core/models/transfer-book-import.model';
import { TRANSFER_BOOK_KIND } from './transfer-book-import.kind';

const voucher = {
  id: 1, row_number: 2, status: 'ready',
  normalized: { number: '94801', date: '2025-01-02', type: 'TCT', gloss: 'COMPRA SEGURO', header_mismatch: false, lines: [{}, {}], totals: { debit: 1215421, credit: 1215421 } },
} as unknown as TransferBookItem;
const item = voucher as unknown as ImportItem;

describe('TRANSFER_BOOK_KIND', () => {
  it('es un paso por mes: pide el mes y ofrece «Cuentas del libro»', () => {
    expect(TRANSFER_BOOK_KIND.periodStep).toBe(true);
    expect(TRANSFER_BOOK_KIND.headerActions?.map((a) => a.label)).toEqual(['Cuentas del libro', 'Códigos SIGAD']);
  });

  it('muestra una fila por comprobante con número SIGAD, glosa, líneas y total', () => {
    expect(TRANSFER_BOOK_KIND.columns.map((c) => c.value(item))).toEqual(['2025-01-02', '94801', 'COMPRA SEGURO', '2', '$1.215.421']);
  });

  it('la confirmación en bloque de cuentas sin auxiliar dice que se importa sin auxiliar', () => {
    const text = TRANSFER_BOOK_KIND.bulkVerifyConfirm?.['ACCOUNT_WITHOUT_AUXILIARY']?.([item, item, item]);
    expect(TRANSFER_BOOK_KIND.bulkVerifyCodes).toContain('ACCOUNT_WITHOUT_AUXILIARY');
    expect(text?.message).toContain('3 comprobantes');
    expect(text?.message).toContain('SIN auxiliar');
  });

  it('toda confirmación en bloque tiene su texto propio (la genérica leería campos que estas advertencias no traen)', () => {
    for (const code of TRANSFER_BOOK_KIND.bulkVerifyCodes ?? []) {
      expect(TRANSFER_BOOK_KIND.bulkVerifyConfirm?.[code], code).toBeDefined();
    }
  });
});
