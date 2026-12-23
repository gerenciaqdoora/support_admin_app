import { ACCOUNT_AUXILIARY_ISSUE_LABELS } from '@core/imports/cuenta-auxiliares-v1';
import { AccountAuxiliaryItem } from '@core/models/account-auxiliary-import.model';
import { DisbursementImportParserService } from '@core/services/disbursement-import-parser.service';
import { DisbursementImportService } from '@core/services/disbursement-import.service';
import { DISBURSEMENT_KIND } from './disbursement-import.kind';

describe('DISBURSEMENT_KIND', () => {
  const item = { id: 1, row_number: 5, normalized: { code: '230', name: 'CAJA CHICA', rut: null, document_type: null, person_type: null }, warnings: [] } as unknown as AccountAuxiliaryItem;

  it('apunta a la API, el lector y las etiquetas de concepto', () => {
    expect(DISBURSEMENT_KIND.api).toBe(DisbursementImportService);
    expect(DISBURSEMENT_KIND.parser).toBe(DisbursementImportParserService);
    expect(DISBURSEMENT_KIND.issueLabels).toBe(ACCOUNT_AUXILIARY_ISSUE_LABELS);
    expect(DISBURSEMENT_KIND.alertName).toBe('disbursement-import');
  });

  it('muestra la cuenta maestra Desembolso y verifica en bloque los vínculos a existentes', () => {
    expect(DISBURSEMENT_KIND.masterAccountLabel).toBe('Cuenta maestra Desembolso');
    expect(DISBURSEMENT_KIND.masterName).toBe('Desembolso');
    expect(DISBURSEMENT_KIND.bulkVerifyCodes).toEqual(['BROKEN_CHARACTERS', 'CONCEPT_EXISTS']);
    expect(DISBURSEMENT_KIND.bulkVerifyLabels?.['CONCEPT_EXISTS']).toBe('Confirmar todas');
    expect(DISBURSEMENT_KIND.bulkVerifyLabels?.['BROKEN_CHARACTERS']).toBeUndefined();
    expect(DISBURSEMENT_KIND.accountReviewStep).toBeUndefined();
  });

  it('lista código y nombre', () => {
    expect(DISBURSEMENT_KIND.columns.map((c) => c.header)).toEqual(['Código', 'Nombre']);
    expect(DISBURSEMENT_KIND.columns.map((c) => c.value(item))).toEqual(['230', 'CAJA CHICA']);
  });

  it('el texto de la confirmación en bloque nombra los auxiliares existentes', () => {
    const items = [{ warnings: [{ code: 'CONCEPT_EXISTS', verified: false, original: 'CAJA CHICA' }] }] as never[];

    const confirm = DISBURSEMENT_KIND.bulkVerifyConfirm?.['CONCEPT_EXISTS']?.(items);

    expect(confirm?.title).toBe('¿Vincular a los auxiliares existentes?');
    expect(confirm?.message).toContain('1 filas');
    expect(confirm?.message).toContain('CAJA CHICA');
  });
});
