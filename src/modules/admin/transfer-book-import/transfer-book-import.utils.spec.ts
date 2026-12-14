import { TransferBookIssue } from '@core/models/transfer-book-import.model';
import { balanceState, headerWarnings, issuesOfLine, money, periodLabel, sourceLabel, wholeVoucherIssues } from './transfer-book-import.utils';

describe('utilidades del libro de traspasos', () => {
  it('rotula cómo se encontró el auxiliar', () => {
    expect(sourceLabel('code')).toBe('Por código');
    expect(sourceLabel('rut')).toBe('Por RUT · confirmar');
    expect(sourceLabel('name')).toBe('Por nombre · confirmar');
    expect(sourceLabel('chosen')).toBe('Elegido');
    expect(sourceLabel(null)).toBe('');
  });

  it('estado de cuadratura con los tres casos del Portal Cliente', () => {
    expect(balanceState(100, 100)).toEqual({ kind: 'square', text: 'COMPROBANTE CUADRADO' });
    expect(balanceState(100, 40).text).toBe('COMPROBANTE DESCUADRADO: FALTAN $60 PARA EL HABER');
    expect(balanceState(40, 100).text).toBe('COMPROBANTE DESCUADRADO: FALTAN $60 PARA EL DEBE');
    expect(balanceState(0, 0).kind).toBe('empty');
  });

  it('formatea el mes en palabras y los montos en pesos chilenos', () => {
    expect(periodLabel('2025-01')).toBe('Enero 2025');
    expect(periodLabel('2025-12')).toBe('Diciembre 2025');
    expect(periodLabel(null)).toBe('');
    expect(money(1215421)).toBe('$1.215.421');
  });

  it('separa las observaciones de una línea de las del comprobante completo', () => {
    const issues: TransferBookIssue[] = [{ code: 'A', message: 'x', lines: [0] }, { code: 'B', message: 'y', lines: [1] }, { code: 'UNBALANCED', message: 'z', lines: [] }];
    expect(issuesOfLine(issues, 1).map((i) => i.code)).toEqual(['B']);
    expect(wholeVoucherIssues(issues).map((i) => i.code)).toEqual(['UNBALANCED']);
  });

  it('rotula el cliente del documento como fuente del auxiliar', () => {
    expect(sourceLabel('client')).toBe('Cliente del documento');
  });

  it('separa las advertencias del documento (sin línea) que siguen pendientes', () => {
    const w: TransferBookIssue[] = [{ code: 'CLIENT_BY_RUT', message: '', lines: [], verified: false }, { code: 'AUXILIARY_BY_NAME', message: '', lines: [1] }, { code: 'X', message: '', lines: [], verified: true }];
    expect(headerWarnings(w).map((i) => i.code)).toEqual(['CLIENT_BY_RUT']);
  });
});
