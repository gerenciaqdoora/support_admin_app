import { describe, expect, it } from 'vitest';
import { alternateHintOf, alternateInfoOf, isAlternate, rememberableOf, sameAsAuxiliary, sameAsRow } from './alternate-codes';

describe('códigos alternativos', () => {
  it('arma las resoluciones misma ficha', () => {
    expect(sameAsRow(12)).toEqual({ type: 'same_as', target: 'row', item_id: 12 });
    expect(sameAsAuxiliary(7)).toEqual({ type: 'same_as', target: 'auxiliary', auxiliary_id: 7 });
  });

  it('reconoce una fila alternativa y su destino', () => {
    const item = { normalized: { resolution: sameAsRow(3) }, infos: [{ code: 'ALTERNATE_CODE', level: 'info' as const, field: null, message: 'x', target: { kind: 'row' as const, row_number: 3, name: 'la fila 3' } }] };
    expect(isAlternate(item.normalized)).toBe(true);
    expect(alternateInfoOf(item.infos)?.name).toBe('la fila 3');
    expect(isAlternate({ resolution: { type: 'create_new' } })).toBe(false);
  });

  it('toma la propuesta del primer error resoluble', () => {
    expect(alternateHintOf([{ code: 'NAME_REQUIRED' }, { code: 'RUT_DUPLICATED', alternate: { item_id: 4 } }])).toEqual({ item_id: 4 });
    expect(alternateHintOf([{ code: 'NAME_REQUIRED' }])).toBeNull();
  });

  it('lee el par recordable de una observación de línea', () => {
    expect(rememberableOf({ code: 'AUXILIARY_REQUIRED', rememberable: { account_code: '1101014', analysis_code: '19999999' } }))
      .toEqual({ account_code: '1101014', analysis_code: '19999999' });
    expect(rememberableOf({ code: 'AUXILIARY_REQUIRED' })).toBeNull();
  });
});
