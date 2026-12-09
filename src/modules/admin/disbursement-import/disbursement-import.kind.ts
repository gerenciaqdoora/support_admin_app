import { ACCOUNT_AUXILIARY_ISSUE_LABELS } from '@core/imports/cuenta-auxiliares-v1';
import { ImportItem, ImportKind } from '@core/imports/import-kind';
import { AccountAuxiliaryItem } from '@core/models/account-auxiliary-import.model';
import { DisbursementImportParserService } from '@core/services/disbursement-import-parser.service';
import { DisbursementImportService } from '@core/services/disbursement-import.service';
import { AccountAuxiliaryItemDialogData, AccountAuxiliaryItemPanelComponent } from '../account-auxiliary-import/account-auxiliary-item-panel/account-auxiliary-item-panel.component';

/** Confirmación de «verificar todo» para CONCEPT_EXISTS: vincula las filas a los conceptos que ya existen (Desembolsos y Desembolsos por pagar). */
export const conceptExistsConfirm = (items: ImportItem[]) => ({
  title: '¿Vincular a los auxiliares existentes?',
  message: `Se vincularán ${items.length} filas a auxiliares que ya existen con el mismo nombre, sin modificarlos, y se les agregará su código SIGAD. Ejemplos: ${items.slice(0, 3)
    .flatMap((i) => i.warnings.filter((w) => w.code === 'CONCEPT_EXISTS' && !w.verified).map((w) => w.original)).join(' · ')}`,
  confirmText: 'Vincular',
});

/** Rótulo del botón en bloque de CONCEPT_EXISTS: aquí no se «verifica» un texto, se confirma el vínculo (Desembolsos y Desembolsos por pagar). */
export const conceptExistsBulkLabels: Partial<Record<string, string>> = { CONCEPT_EXISTS: 'Confirmar todas' };

/** Importación de Desembolsos: auxiliares de concepto asociados a la cuenta maestra Desembolso, desde el archivo de SIGAD. */
export const DISBURSEMENT_KIND: ImportKind = {
  key: 'disbursements',
  title: 'Importar desembolsos',
  formatLabel: 'Formato SIGAD · cuenta mayor',
  uploadTitle: 'Arrastre el archivo de Desembolsos de SIGAD (.xls o .xlsx)',
  uploadAccept: '.xls,.xlsx',
  templateFileName: 'plantilla-desembolsos.xlsx',
  templateLinkText: 'Descargar plantilla',
  alertName: 'disbursement-import',
  executeWarning: 'Crea los auxiliares de concepto y los asocia a la cuenta Desembolso',
  searchLabel: 'Buscar por código o nombre',
  masterAccountLabel: 'Cuenta maestra Desembolso',
  masterName: 'Desembolso',
  memberLabelPlural: 'desembolsos',
  api: DisbursementImportService,
  parser: DisbursementImportParserService,
  issueLabels: ACCOUNT_AUXILIARY_ISSUE_LABELS,
  bulkVerifyCodes: ['BROKEN_CHARACTERS', 'CONCEPT_EXISTS'],
  bulkVerifyLabels: conceptExistsBulkLabels,
  bulkVerifyConfirm: {
    CONCEPT_EXISTS: conceptExistsConfirm,
  },
  columns: [
    { header: 'Código', widthClass: 'w-28', value: (i) => (i as AccountAuxiliaryItem).normalized.code ?? '' },
    { header: 'Nombre', value: (i) => (i as AccountAuxiliaryItem).normalized.name ?? '' },
  ],
  openItem: ({ dialog, companyId, sessionId, item, api, onChanged }) => {
    const data: AccountAuxiliaryItemDialogData = { companyId, sessionId, item: item as AccountAuxiliaryItem, api, onChanged, conceptOnly: true };

    return dialog.open(AccountAuxiliaryItemPanelComponent, { panelClass: 'dialog-panel', width: '720px', maxWidth: '95vw', maxHeight: '92vh', data });
  },
};
