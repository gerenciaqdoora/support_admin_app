import { SaleBookParserService } from './sale-book-parser.service';

const header = ['Fecha', 'Tipo', 'Número', 'Cód. Cuenta', 'Cuenta', 'Rut Cliente', 'Nombre Clientes', 'CodigoAnalisis', 'Nombre Código Análisis', 'Centro Costo', 'Despacho', 'Nro Docto.', 'Debe', 'Haber'];
// 45665 es el serial de Excel del 08/01/2025.
const row = (type: string, num: number, code: string, debit: number, credit: number, serial = 45665) => [serial, type, num, code, 'X', '77926760-1', 'ISTEC SPA', null, null, null, 72360, String(num), debit, credit];

describe('SaleBookParserService', () => {
  const parser = new SaleBookParserService();

  it('lee DTE y NotaCobro, agrupa por documento y propone el periodo', () => {
    const parsed = parser.fromSheets([
      [header, row('DE33', 57139, '1101006', 1690, 0), row('DE33', 57139, '3101001', 0, 1690)],
      [header, row('TCNC', 930, '1101006', 100, 0), row('TCNC', 930, '1101014', 0, 100)],
    ]);

    expect(parsed.errors).toEqual([]);
    expect(parsed.signature).toBe('SIGAD_LIBRO_VENTAS_V1');
    expect(parsed.rows.map((r) => `${r.columns['type']} ${r.columns['number']}`)).toEqual(['DE33 57139', 'TCNC 930']);
    expect(parsed.periodCounts).toEqual({ '2025-01': 2 });
    expect((parsed.rows[0].columns['lines'] as Record<string, string | null>[])[0]).toMatchObject({ date: '2025-01-08', number: '57139', debit: '1690', rut: '77926760-1' });
  });

  it('exige el RUT y el nombre del cliente', () => {
    const parsed = parser.fromSheets([[header.filter((h) => h !== 'Nombre Clientes'), []]]);
    expect(parsed.errors).toContain('Falta la columna Nombre Clientes.');
  });

  it('rechaza tipos que no son del libro de ventas', () => {
    const parsed = parser.fromSheets([[header, row('TCT', 1, '1101006', 1, 0)]]);
    expect(parsed.errors[0]).toContain('TCT');
  });
});
