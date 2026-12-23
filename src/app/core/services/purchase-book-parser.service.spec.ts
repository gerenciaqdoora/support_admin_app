import { PurchaseBookParserService } from './purchase-book-parser.service';

const HEAD = ['Fecha', 'Tipo', 'Nro Docto.', 'Número', 'Cód. Cuenta', 'Cuenta', 'Rut', 'Nombre Proveedor', 'Centro Costo', 'Despacho', 'CodigoAnalisis',
  'Glosa Detalle', 'Valor Exento', 'Valor Afect 100%', 'Valor Afecto Proporcional', 'Valor Afect Exento', 'Debe', 'Haber'];
const row = (o: Partial<Record<string, unknown>> = {}) => {
  const base: Record<string, unknown> = { Fecha: '2025-01-21', Tipo: 'TCFCE', 'Nro Docto.': '3307420', Número: 2807420, 'Cód. Cuenta': '2101001', Rut: '99225000-3',
    'Nombre Proveedor': 'CHUBB', Debe: 0, Haber: 84907, ...o };
  return HEAD.map((h) => base[h] ?? null);
};

describe('PurchaseBookParserService', () => {
  const parser = new PurchaseBookParserService();

  it('agrupa por Número, informa el mes y deja la emisión como supuesta sin libro', () => {
    const parsed = parser.fromMatrix([HEAD, row({ 'Nro Docto.': '0', 'Cód. Cuenta': '1101008', Debe: 3251, Haber: 0 }), row()]);
    expect(parsed.errors).toEqual([]);
    expect(parsed.signature).toBe('SIGAD_LIBRO_COMPRAS_V1');
    expect(parsed.periods).toEqual(['2025-01']);
    expect(parsed.rows[0].columns).toMatchObject({ type: 'TCFCE', number: '2807420', emission_source: 'assumed' });
  });

  it('con el libro oficial propone la emisión y lo informa', () => {
    const parsed = parser.fromMatrix([HEAD, row()]);
    const enriched = parser.applyOfficialBook(parsed, [['', 'Fecha', 'N° Docto.', 'Tipo', 'Razón Social', 'R.U.T'], ['', '2024-12-19', 3307420, 'F.ELECT.', 'X', '99225000-3']]);
    expect(enriched.rows[0].columns).toMatchObject({ emission_date: '2024-12-19', emission_source: 'book' });
    expect(enriched.companionNote).toBe('Libro de compras de SIGAD: 1 de 1 documentos con fecha de emisión.');
  });

  it('rechaza tipos ajenos y documentos repetidos', () => {
    expect(parser.fromMatrix([HEAD, row({ Tipo: 'DE33' })]).errors[0]).toContain('no son del libro de compras');
    expect(parser.fromMatrix([HEAD, row(), row({ Número: 9 })]).errors[0]).toContain('mismo documento');
  });

  it('nombra las columnas que faltan', () => {
    expect(parser.fromMatrix([HEAD.filter((h) => h !== 'Rut'), row()]).errors).toEqual(['Falta la columna Rut.']);
  });
});
