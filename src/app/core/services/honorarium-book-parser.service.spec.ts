import { HonorariumBookParserService } from './honorarium-book-parser.service';

const HEADER = ['Fecha', 'Tipo', 'Número', 'Cód. Cuenta', 'Cuenta', 'Rut', 'Nombre', 'Codigo', 'Glosa del comprobante', 'Centro Costo', 'Despacho', 'Nro Docto.', 'Debe', 'Haber'];
const row = (account: string, number: string, debit: number, credit: number, type = 'TCBHE', folio = '525') =>
  ['2025-01-10', type, number, account, 'CUENTA', '11222333-4', 'PRESTADOR', null, 'ASESORIA', null, 0, folio, debit, credit];

describe('HonorariumBookParserService', () => {
  const parser = new HonorariumBookParserService();

  it('agrupa por documento, reconoce el formato y propone el mes', () => {
    const parsed = parser.fromMatrix([HEADER, row('2101003', '1', 0, 50000), row('2101010', '1', 0, 8480), row('4101006', '1', 58480, 0), row('2101003', '2', 0, 100, 'TCBHE', '526'), row('4101006', '2', 100, 0, 'TCBHE', '526')]);

    expect(parsed.signature).toBe('SIGAD_LIBRO_HONORARIOS_V1');
    expect(parsed.rows).toHaveLength(2);
    expect((parsed.rows[0].columns['lines'] as unknown[]).length).toBe(3);
    expect(parsed.periods).toBeTruthy();
    expect(parsed.errors).toEqual([]);
  });

  it('nombra la columna que falta y no acepta un archivo de traspasos', () => {
    const sinRut = HEADER.map((h) => (h === 'Rut' ? 'Otra' : h));

    expect(parser.fromMatrix([sinRut, row('2101003', '1', 0, 1)]).errors).toEqual(['Falta la columna Rut.']);
    expect(parser.fromMatrix([['Fecha', 'Tipo'], ['2025-01-01', 'TCT']]).signature).toBe('');
  });

  it('rechaza tipos que no son del libro y documentos repetidos', () => {
    expect(parser.fromMatrix([HEADER, row('2101003', '1', 0, 1, 'TCT')]).errors[0]).toContain('no son del libro de honorarios');
    expect(parser.fromMatrix([HEADER, row('2101003', '1', 0, 1), row('2101003', '2', 0, 1)]).errors[0]).toContain('el mismo documento');
  });

  it('deja pasar TCBHT para que el servidor lo omita', () => {
    expect(parser.fromMatrix([HEADER, row('2101003', '1', 0, 1, 'TCBHT')]).errors).toEqual([]);
  });

  it('no envía nada fuera de las 14 columnas', () => {
    const parsed = parser.fromMatrix([[...HEADER, 'Extra'], [...row('2101003', '1', 0, 1), 'x']]);

    expect(Object.keys((parsed.rows[0].columns['lines'] as Record<string, unknown>[])[0])).toHaveLength(14);
  });
});
