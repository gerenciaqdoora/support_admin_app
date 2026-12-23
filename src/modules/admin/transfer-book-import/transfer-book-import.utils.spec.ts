import { TransferBookIssue, TransferBookLine } from '@core/models/transfer-book-import.model';
import { cellExplanation, balanceState, headerWarnings, issuesOfLine, money, periodLabel, sourceLabel, wholeVoucherIssues } from './transfer-book-import.utils';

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

  it('rotula al proveedor del documento', () => {
    expect(sourceLabel('provider')).toBe('Proveedor del documento');
  });

  it('separa las advertencias del documento (sin línea) que siguen pendientes', () => {
    const w: TransferBookIssue[] = [{ code: 'CLIENT_BY_RUT', message: '', lines: [], verified: false }, { code: 'AUXILIARY_BY_NAME', message: '', lines: [1] }, { code: 'X', message: '', lines: [], verified: true }];
    expect(headerWarnings(w).map((i) => i.code)).toEqual(['CLIENT_BY_RUT']);
  });

  describe('cellExplanation', () => {
    const line = (extra: Partial<TransferBookLine> = {}): TransferBookLine => ({
      index: 0, account_code: '1101014', account_display: '1101014000', account_name: 'DESEMBOLSOS', account_kind: 'CONCEPT', rut: null, name: null,
      analysis_code: '72828', analysis_name: null, auxiliary_id: 5, auxiliary_name: 'AUX', auxiliary_source: 'code', cost_center: null, cost_center_id: null,
      cost_center_name: null, dispatch: null, document_number: '49809', gloss: null, debit: 100, credit: 0, ...extra,
    });

    it('explica «Por código» con el CodAnálisis y la cuenta', () => {
      const text = cellExplanation(line(), 'auxiliary');
      expect(text).toContain('Por código');
      expect(text).toContain('72828');
      expect(text).toContain('auxiliar de concepto');
    });

    it('pide confirmar cuando se halló por RUT o por nombre', () => {
      expect(cellExplanation(line({ auxiliary_source: 'rut', rut: '76123456-0' }), 'auxiliary')).toContain('confirmarlo');
      expect(cellExplanation(line({ auxiliary_source: 'name' }), 'auxiliary')).toContain('confirmarlo');
    });

    it('una cuenta sin auxiliar explica que la línea se importa sin él', () => {
      expect(cellExplanation(line({ account_kind: 'NONE', auxiliary_source: null, auxiliary_name: null }), 'auxiliary')).toContain('sin auxiliar');
    });

    it('el despacho en cero no se guarda y avisa si la cuenta lo exige', () => {
      expect(cellExplanation(line({ dispatch: null, dispatch_required: true }), 'dispatch')).toContain('La cuenta lo exige');
      expect(cellExplanation(line({ dispatch: '72828' }), 'dispatch')).toContain('distinto de cero');
    });

    it('el centro de costo del archivo no se registra si la empresa no los usa', () => {
      expect(cellExplanation(line({ cost_center: 'ADM' }), 'cost_center', { costCenterEnabled: false })).toContain('no trabaja con centros de costo');
    });
  });
});
