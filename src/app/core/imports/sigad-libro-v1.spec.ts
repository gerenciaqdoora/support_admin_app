import { TransferBookParserService } from '../services/transfer-book-parser.service';
import { SIGAD_LIBRO_V1, TRANSFER_BOOK_ISSUE_LABELS, groupVouchers, periodsOf } from './sigad-libro-v1';

const line = (over: Record<string, string | null> = {}) => ({
  date: '2025-01-02', type: 'TCT', number: '94801', account_code: '1101002', account_name: 'BANCO A', rut: null, name: null,
  analysis_code: null, analysis_name: null, counterpart: null, header_gloss: 'GLOSA', cost_center: null, dispatch: '0',
  document_number: '0', line_gloss: 'G', debit: '100', credit: '0', ...over,
});

describe('SIGAD_LIBRO_V1', () => {
  it('declara las 17 columnas del libro, espejo del backend', () => {
    expect(Object.keys(SIGAD_LIBRO_V1.headers)).toHaveLength(17);
    expect(SIGAD_LIBRO_V1.code).toBe('SIGAD_LIBRO_V1');
    expect(SIGAD_LIBRO_V1.supportedTypes).toEqual(['TCT']);
  });

  it('agrupa las líneas por número en el orden del archivo, con la fila de la primera línea', () => {
    const rows = groupVouchers([
      { excelRow: 2, line: line() },
      { excelRow: 3, line: line({ account_code: '1101003', debit: '0', credit: '100' }) },
      { excelRow: 4, line: line({ number: '94802' }) },
    ]);
    expect(rows.map((r) => [r.row_number, r.columns['number'], (r.columns['lines'] as unknown[]).length])).toEqual([[2, '94801', 2], [4, '94802', 1]]);
  });

  it('lista los meses del archivo, ordenados y sin repetir', () => {
    expect(periodsOf([line(), line({ date: '2025-02-01' }), line({ date: '2025-01-15' }), line({ date: null })])).toEqual(['2025-01', '2025-02']);
  });

  it('traduce los códigos de validación que entrega el backend', () => {
    expect(TRANSFER_BOOK_ISSUE_LABELS['UNBALANCED']).toBe('Descuadrado');
    expect(TRANSFER_BOOK_ISSUE_LABELS['AUXILIARY_NOT_ASSOCIATED']).toBe('Auxiliar sin asociar');
  });
});

describe('TransferBookParserService.fromMatrix', () => {
  const header = ['Fecha', 'Tipo', 'Número', 'Cód. Cuenta', 'Cuenta', 'Rut', 'Nombre', 'CodAnálisis', 'Nombre Código Análisis', 'Recibido De / Girado A', 'Glosa del comprobante', 'Centro Costo', 'Despacho', 'Nro Docto.', 'Glosa Detalle', 'Debe', 'Haber'];
  const parser = new TransferBookParserService();

  it('convierte la fecha serial de Excel, agrupa por comprobante y detecta el mes', () => {
    const r = parser.fromMatrix([header,
      [45659, 'TCT', 94801, '1101002', 'BANCO A', null, 'X', null, null, null, 'GLOSA', null, 0, '0', 'G', 0, 100],
      [45659, 'TCT', 94801, '1101003', 'BANCO B', null, 'X', null, null, null, 'GLOSA', null, 0, '0', 'G', 100, 0]]);
    expect(r.errors).toEqual([]);
    expect(r.rows).toHaveLength(1);
    expect((r.rows[0].columns['lines'] as Record<string, string | null>[])[0]['date']).toBe('2025-01-02');
    expect(r.periods).toEqual(['2025-01']);
    expect(r.signature).toBe('SIGAD_LIBRO_V1');
  });

  it('no envía «Recibido De / Girado A»: es un nombre de persona que el proceso no usa (minimización)', () => {
    const r = parser.fromMatrix([header, [45659, 'TCT', 94801, '1101002', 'BANCO A', null, 'X', null, null, 'PERSONA NO USADA', 'GLOSA', null, 0, '0', 'G', 0, 100]]);
    const lineSent = (r.rows[0].columns['lines'] as Record<string, string | null>[])[0];
    expect(lineSent['counterpart']).toBeNull();
    expect(JSON.stringify(r.rows)).not.toContain('PERSONA NO USADA');
  });

  it('rechaza un archivo sin la columna Haber', () => {
    expect(parser.fromMatrix([header.slice(0, 16)]).errors).toContain('Falta la columna Haber.');
  });

  it('rechaza comprobantes que no son de traspaso', () => {
    const otro = parser.fromMatrix([header, [45659, 'TCE', 1, '1101002', 'B', null, null, null, null, null, 'G', null, 0, '0', 'G', 1, 0]]);
    expect(otro.errors).toContain('El archivo trae comprobantes que no son de traspaso (TCE).');
    expect(otro.signature).toBe('');
  });

  it('avisa si el archivo no trae comprobantes', () => {
    expect(parser.fromMatrix([header]).errors).toContain('El archivo no contiene comprobantes bajo los encabezados.');
  });
});
