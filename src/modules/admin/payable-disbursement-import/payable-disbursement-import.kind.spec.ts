import { ACCOUNT_AUXILIARY_ISSUE_LABELS } from '@core/imports/cuenta-auxiliares-v1';
import { AccountAuxiliaryItem } from '@core/models/account-auxiliary-import.model';
import { PayableDisbursementImportParserService } from '@core/services/payable-disbursement-import-parser.service';
import { PayableDisbursementImportService } from '@core/services/payable-disbursement-import.service';
import { PAYABLE_DISBURSEMENT_KIND } from './payable-disbursement-import.kind';

describe('PAYABLE_DISBURSEMENT_KIND', () => {
  const item = { id: 1, row_number: 5, normalized: { code: '230', name: 'A & A BROKERS', rut: null, document_type: null, person_type: null, matched: { id: 9, by: 'name', name: 'A & A BROKERS', document_type: '03', rut: '760864285' } }, warnings: [] } as unknown as AccountAuxiliaryItem;

  it('apunta a la API, el lector y las etiquetas del paso por cuenta', () => {
    expect(PAYABLE_DISBURSEMENT_KIND.api).toBe(PayableDisbursementImportService);
    expect(PAYABLE_DISBURSEMENT_KIND.parser).toBe(PayableDisbursementImportParserService);
    expect(PAYABLE_DISBURSEMENT_KIND.issueLabels).toBe(ACCOUNT_AUXILIARY_ISSUE_LABELS);
    expect(PAYABLE_DISBURSEMENT_KIND.alertName).toBe('payable-disbursement-import');
  });

  it('muestra la cuenta maestra Desembolso por pagar y verifica en bloque la creación de fichas', () => {
    expect(PAYABLE_DISBURSEMENT_KIND.masterAccountLabel).toBe('Cuenta maestra Desembolso por pagar');
    expect(PAYABLE_DISBURSEMENT_KIND.masterName).toBe('Desembolso por pagar');
    expect(PAYABLE_DISBURSEMENT_KIND.bulkVerifyCodes).toEqual(['BROKEN_CHARACTERS', 'AUXILIARY_TO_CREATE']);
  });

  it('lista código, documento (el de la ficha cruzada si el archivo no lo trae) y nombre', () => {
    expect(PAYABLE_DISBURSEMENT_KIND.columns.map((c) => c.header)).toEqual(['Código', 'Documento', 'Nombre']);
    expect(PAYABLE_DISBURSEMENT_KIND.columns.map((c) => c.value(item))).toEqual(['230', '76.086.428-5', 'A & A BROKERS']);
  });
});
