import { TestBed } from '@angular/core/testing';
import { AccountAuxiliaryParserService } from './account-auxiliary-parser.service';
import { PayableDisbursementImportParserService } from './payable-disbursement-import-parser.service';

describe('PayableDisbursementImportParserService', () => {
  const matrix = [['Sistema de Contabilidad'], [], ['Cuenta Mayor:', 2101030], ['Código', 'Descripción'], [230, 'A & A BROKERS'], [604, 'A&B PACIFIC LOG. LTDA']];
  const adapt = (m: unknown[][]) => TestBed.inject(PayableDisbursementImportParserService).adapt(TestBed.inject(AccountAuxiliaryParserService).fromMatrix(m));

  it('toma la cuenta mayor del archivo, la copia a cada fila y usa el formato DESEMBOLSOS_V1', () => {
    const parsed = adapt(matrix);

    expect(parsed.errors).toEqual([]);
    expect(parsed.signature).toBe('DESEMBOLSOS_V1');
    expect(parsed.account_code).toBe('2101030');
    expect(parsed.rows[0].columns).toEqual({ code: '230', name: 'A & A BROKERS', rut: null, account_code: '2101030' });
  });

  it('acepta una columna Rut opcional: la cuenta exige auxiliares con RUT', () => {
    const parsed = adapt([['Cuenta Mayor:', 2101030], ['Código', 'Descripción', 'Rut'], [1, 'X', '12345678-5']]);

    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0].columns['rut']).toBe('12345678-5');
    expect(parsed.signature).toBe('DESEMBOLSOS_V1');
  });

  it('conserva los errores del lector base', () => {
    expect(adapt([['Código', 'Descripción'], [1, 'X']]).errors[0]).toContain('Cuenta Mayor');
  });

  it('la plantilla es un archivo', () => {
    expect(TestBed.inject(PayableDisbursementImportParserService).buildTemplateFile()).toBeInstanceOf(Blob);
  });
});
