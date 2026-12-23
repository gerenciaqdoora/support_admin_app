import { AccountAuxiliaryParserService } from './account-auxiliary-parser.service';

const parser = new AccountAuxiliaryParserService();

// Layout sin RUT: código en B, descripción en E; la cuenta mayor en la fila 3.
const conceptos: unknown[][] = [
  [null, null, null, 'Sistema de Contabilidad ', null, null],
  [null, null, null, null, null, null],
  [null, null, null, 'Cuenta Mayor:', null, '1101014'],
  [null, 'Código', null, null, 'Descripción', null],
  [null, '230', null, null, 'A & A BROKERS                  ', null],
  [null, '604', null, null, 'A&B PACIFIC LOG. LTDA', null],
  [null, null, null, null, null, null],
];

// Layout con RUT: código en A, descripción en D, Rut en F.
const conRut: unknown[][] = [
  [null, null, 'Sistema de Contabilidad ', null, null, null],
  [null, null, null, null, null, null],
  [null, null, 'Cuenta Mayor:', null, '1101010', null],
  ['Código', null, null, 'Descripción', null, 'Rut'],
  [30050, null, null, 'AARON MARTINEZ', null, '16104588-8'],
  [30134, null, null, 'ABRAHAM BASCUÑAN', null, null],
];

describe('AccountAuxiliaryParserService.fromMatrix', () => {
  it('lee un archivo sin columna Rut: cuenta mayor, columnas por cabecera y filas con su número de fila de Excel', () => {
    const r = parser.fromMatrix(conceptos);

    expect(r.errors).toEqual([]);
    expect(r.signature).toBe('CUENTA_AUXILIARES_V1');
    expect(r.account_code).toBe('1101014');
    expect(r.has_rut_column).toBe(false);
    expect(r.headers).toEqual({ code: 'Código', name: 'Descripción' });
    expect(r.rows).toEqual([
      { row_number: 5, columns: { code: '230', name: 'A & A BROKERS', rut: null } },
      { row_number: 6, columns: { code: '604', name: 'A&B PACIFIC LOG. LTDA', rut: null } },
    ]);
  });

  it('lee un archivo con columna Rut aunque las columnas estén en otra posición', () => {
    const r = parser.fromMatrix(conRut);

    expect(r.errors).toEqual([]);
    expect(r.account_code).toBe('1101010');
    expect(r.has_rut_column).toBe(true);
    expect(r.headers).toEqual({ code: 'Código', name: 'Descripción', rut: 'Rut' });
    expect(r.rows[0].columns).toEqual({ code: '30050', name: 'AARON MARTINEZ', rut: '16104588-8' });
    expect(r.rows[1].columns['rut']).toBeNull();
  });

  it('informa si no encuentra la cuenta mayor', () => {
    const sinCuenta = conceptos.map((row, i) => (i === 2 ? [null, null, null, null, null, null] : row));

    expect(parser.fromMatrix(sinCuenta).errors).toContain('No se encontró la cuenta mayor del archivo (celda «Cuenta Mayor:»).');
  });

  it('informa si faltan las columnas Código o Descripción', () => {
    const sinDescripcion = conceptos.map((row, i) => (i === 3 ? [null, 'Código', null, null, null, null] : row));

    expect(parser.fromMatrix(sinDescripcion).errors).toContain('Falta la columna Descripción.');
  });

  it('informa si el archivo no trae filas bajo los encabezados', () => {
    expect(parser.fromMatrix(conceptos.slice(0, 4)).errors).toContain('El archivo no contiene auxiliares bajo los encabezados.');
  });
});
