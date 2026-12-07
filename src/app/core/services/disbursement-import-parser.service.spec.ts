import { TestBed } from '@angular/core/testing';
import { AccountAuxiliaryParserService } from './account-auxiliary-parser.service';
import { DisbursementImportParserService } from './disbursement-import-parser.service';

describe('DisbursementImportParserService', () => {
  const matrix = [['Sistema de Contabilidad'], [], ['Cuenta Mayor:', 1101014], ['Código', 'Descripción'], [230, 'A & A BROKERS'], [604, 'A&B PACIFIC LOG. LTDA']];
  const adapt = (m: unknown[][]) => TestBed.inject(DisbursementImportParserService).adapt(TestBed.inject(AccountAuxiliaryParserService).fromMatrix(m));

  it('toma la cuenta mayor del archivo y la copia a cada fila', () => {
    const parsed = adapt(matrix);

    expect(parsed.errors).toEqual([]);
    expect(parsed.signature).toBe('DESEMBOLSOS_V1');
    expect(parsed.account_code).toBe('1101014');
    expect(parsed.rows.length).toBe(2);
    expect(parsed.rows[0].columns).toEqual({ code: '230', name: 'A & A BROKERS', rut: null, account_code: '1101014' });
  });

  it('rechaza un archivo con columna Rut: los desembolsos son de concepto', () => {
    const parsed = adapt([['Cuenta Mayor:', 1101014], ['Código', 'Descripción', 'Rut'], [1, 'X', '12345678-5']]);

    expect(parsed.errors[0]).toContain('no debe traer la columna Rut');
    expect(parsed.signature).toBe('');
  });

  it('conserva los errores del lector base', () => {
    expect(adapt([['Código', 'Descripción'], [1, 'X']]).errors[0]).toContain('Cuenta Mayor');
  });
});
