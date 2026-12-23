import { IncomeBookParserService } from './income-book-parser.service';
import { TransferBookParserService } from './transfer-book-parser.service';

const HEADER = ['Fecha', 'Tipo', 'Número', 'Cód. Cuenta', 'Cuenta', 'Rut', 'Nombre', 'CodAnálisis', 'Nombre Código Análisis', 'Recibido De / Girado A',
  'Glosa del comprobante', 'Centro Costo', 'Despacho', 'Nro Docto.', 'Glosa Detalle', 'Debe', 'Haber'];
const row = (type: string, number: string, account: string, debit: number, credit: number) =>
  [45659, type, number, account, 'CUENTA', null, 'NOMBRE', null, 'ANALISIS', 'PAGADOR', 'DEPOSITO', null, '0', '0', 'DETALLE', debit, credit];

describe('IncomeBookParserService', () => {
  const parser = new IncomeBookParserService();

  it('reconoce el formato, agrupa por número y no envía los nombres que el proceso no usa', () => {
    const parsed = parser.fromMatrix([HEADER, row('TCI', '76501', '1101002', 1000, 0), row('TCI', '76501', '1101006', 0, 1000)]);
    const line = (parsed.rows[0].columns['lines'] as Record<string, unknown>[])[0];

    expect(parsed.signature).toBe('SIGAD_LIBRO_INGRESOS_V1');
    expect(parsed.errors).toEqual([]);
    expect(parsed.periods).toEqual(['2025-01']);
    expect(line['date']).toBe('2025-01-02');
    expect(Object.keys(line)).toHaveLength(15);
    expect(Object.keys(line)).not.toContain('counterpart');
    expect(Object.keys(line)).not.toContain('analysis_name');
  });

  it('rechaza un archivo de traspasos', () => {
    const parsed = parser.fromMatrix([HEADER, row('TCT', '1', '1101002', 1, 0)]);

    expect(parsed.signature).toBe('');
    expect(parsed.errors[0]).toContain('no son de ingreso');
  });

  it('el lector del libro de traspasos sigue igual: 17 claves y la contraparte en null', () => {
    const parsed = new TransferBookParserService().fromMatrix([HEADER, row('TCT', '1', '1101002', 1, 0)]);
    const line = (parsed.rows[0].columns['lines'] as Record<string, unknown>[])[0];

    expect(parsed.signature).toBe('SIGAD_LIBRO_V1');
    expect(Object.keys(line)).toHaveLength(17);
    expect(line['counterpart']).toBeNull();
  });
});
