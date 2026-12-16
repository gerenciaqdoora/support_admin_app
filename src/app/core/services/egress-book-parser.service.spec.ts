import { EgressBookParserService } from './egress-book-parser.service';

const HEADER = ['Fecha', 'Tipo', 'Número', 'Cód. Cuenta', 'Cuenta', 'Rut', 'Nombre', 'CodAnálisis', 'Nombre Código Análisis', 'Recibido De / Girado A',
  'Glosa del comprobante', 'Centro Costo', 'Despacho', 'Nro Docto.', 'Glosa Detalle', 'Debe', 'Haber'];
const row = (type: string, number: string, account: string, debit: number, credit: number) =>
  [45659, type, number, account, 'CUENTA', null, 'NOMBRE', null, 'ANALISIS', 'BENEFICIARIO', 'PAGO', null, '0', '0', 'DETALLE', debit, credit];

describe('EgressBookParserService', () => {
  const parser = new EgressBookParserService();

  it('reconoce el formato TCE, agrupa por número y no envía los nombres que el proceso no usa', () => {
    const parsed = parser.fromMatrix([HEADER, row('TCE', '150001', '1101014', 1000, 0), row('TCE', '150001', '1101003', 0, 1000)]);
    const line = (parsed.rows[0].columns['lines'] as Record<string, unknown>[])[0];

    expect(parsed.signature).toBe('SIGAD_LIBRO_EGRESOS_V1');
    expect(parsed.errors).toEqual([]);
    expect(parsed.periods).toEqual(['2025-01']);
    expect(Object.keys(line)).toHaveLength(15);
    expect(Object.keys(line)).not.toContain('counterpart');
  });

  it('rechaza un archivo de ingresos', () => {
    const parsed = parser.fromMatrix([HEADER, row('TCI', '1', '1101002', 1, 0)]);

    expect(parsed.signature).toBe('');
    expect(parsed.errors[0]).toContain('no son de egreso');
  });
});
