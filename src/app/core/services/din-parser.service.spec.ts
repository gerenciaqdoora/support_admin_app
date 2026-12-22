import { DinParserService } from './din-parser.service';
import { SIGAD_DIN_V1 } from '../imports/sigad-din-v1';

const generalMatrix = (rows: Record<string, unknown>[]) => {
  const keys = Object.keys(SIGAD_DIN_V1.general);
  return [keys.map((k) => SIGAD_DIN_V1.general[k]), ...rows.map((r) => keys.map((k) => r[k] ?? null))];
};
const itemsMatrix = (rows: Record<string, unknown>[]) => {
  const keys = Object.keys(SIGAD_DIN_V1.items);
  return [keys.map((k) => SIGAD_DIN_V1.items[k]), ...rows.map((r) => keys.map((k) => r[k] ?? null))];
};

describe('DinParserService', () => {
  const parser = new DinParserService();

  it('une datos generales e ítems por despacho y exige el archivo de ítems', () => {
    const general = parser.fromGeneral(generalMatrix([
      { despacho: 70001, nro_aceptacion: '4240000001-6', fecha_aceptacion: '2025-01-15', valor_fob: 1000 },
      { despacho: 70002, nro_aceptacion: '4240000002-4', fecha_aceptacion: '2025-01-20' },
    ]));
    expect(general.errors).toContain('Cargue el archivo de ítems (Declaraciones Datos Items DI).');
    expect(general.signature).toBe('');

    const joined = parser.joinItems(general, itemsMatrix([{ despacho: 70001, nro_item: 1, partida: '73181500' }, { despacho: 70009, nro_item: 1 }]));
    expect(joined.rows.length).toBe(2);
    expect(joined.rows[0].columns['header']).toEqual(expect.objectContaining({ despacho: '70001', valor_fob: '1000' }));
    expect((joined.rows[0].columns['items'] as unknown[]).length).toBe(1);
    expect(joined.errors).toEqual([]);
    expect(joined.companionNote).toContain('1 DIN sin ítems');
    expect(joined.companionNote).toContain('1 despacho del archivo de ítems sin datos generales');
    expect(joined.periods).toEqual(['2025-01']);
    expect(joined.signature).toBe(SIGAD_DIN_V1.code);
  });
});
