import { ACCOUNT_AUXILIARY_ISSUE_LABELS } from '@core/imports/cuenta-auxiliares-v1';
import { AccountAuxiliaryItem } from '@core/models/account-auxiliary-import.model';
import { PayableDisbursementImportParserService } from '@core/services/payable-disbursement-import-parser.service';
import { PayableDisbursementImportService } from '@core/services/payable-disbursement-import.service';
import { conceptExistsConfirm } from '../disbursement-import/disbursement-import.kind';
import { PAYABLE_DISBURSEMENT_KIND } from './payable-disbursement-import.kind';

describe('PAYABLE_DISBURSEMENT_KIND', () => {
  const item = { id: 1, row_number: 5, normalized: { code: '230', name: 'A & A BROKERS', rut: null, document_type: null, person_type: null }, warnings: [] } as unknown as AccountAuxiliaryItem;

  it('apunta a la API, el lector y las etiquetas del paso por cuenta', () => {
    expect(PAYABLE_DISBURSEMENT_KIND.api).toBe(PayableDisbursementImportService);
    expect(PAYABLE_DISBURSEMENT_KIND.parser).toBe(PayableDisbursementImportParserService);
    expect(PAYABLE_DISBURSEMENT_KIND.issueLabels).toBe(ACCOUNT_AUXILIARY_ISSUE_LABELS);
    expect(PAYABLE_DISBURSEMENT_KIND.alertName).toBe('payable-disbursement-import');
  });

  it('muestra la cuenta maestra Desembolso por pagar y verifica en bloque los vínculos a conceptos existentes', () => {
    expect(PAYABLE_DISBURSEMENT_KIND.masterAccountLabel).toBe('Cuenta maestra Desembolso por pagar');
    expect(PAYABLE_DISBURSEMENT_KIND.masterName).toBe('Desembolso por pagar');
    expect(PAYABLE_DISBURSEMENT_KIND.bulkVerifyCodes).toEqual(['BROKEN_CHARACTERS', 'CONCEPT_EXISTS']);
    expect(PAYABLE_DISBURSEMENT_KIND.bulkVerifyLabels?.['CONCEPT_EXISTS']).toBe('Confirmar todas');
    expect(PAYABLE_DISBURSEMENT_KIND.bulkVerifyConfirm?.['CONCEPT_EXISTS']).toBe(conceptExistsConfirm);
  });

  it('lista código y nombre (son conceptos, sin documento)', () => {
    expect(PAYABLE_DISBURSEMENT_KIND.columns.map((c) => c.header)).toEqual(['Código', 'Nombre']);
    expect(PAYABLE_DISBURSEMENT_KIND.columns.map((c) => c.value(item))).toEqual(['230', 'A & A BROKERS']);
  });
});
