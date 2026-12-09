import { ACCOUNT_AUXILIARY_ISSUE_LABELS } from '@core/imports/cuenta-auxiliares-v1';
import { ImportKind } from '@core/imports/import-kind';
import { AccountAuxiliaryItem } from '@core/models/account-auxiliary-import.model';
import { PayableDisbursementImportParserService } from '@core/services/payable-disbursement-import-parser.service';
import { PayableDisbursementImportService } from '@core/services/payable-disbursement-import.service';
import { documentText } from '../account-auxiliary-import/account-auxiliary-import.kind';
import { AccountAuxiliaryItemDialogData, AccountAuxiliaryItemPanelComponent } from '../account-auxiliary-import/account-auxiliary-item-panel/account-auxiliary-item-panel.component';

/** Importación de Desembolsos por pagar: auxiliares con RUT asociados a la cuenta maestra Desembolso por pagar, desde el archivo de SIGAD. */
export const PAYABLE_DISBURSEMENT_KIND: ImportKind = {
  key: 'payable-disbursements',
  title: 'Importar desembolsos por pagar',
  formatLabel: 'Formato SIGAD · cuenta mayor',
  uploadTitle: 'Arrastre el archivo de Desembolsos por pagar de SIGAD (.xls o .xlsx)',
  uploadAccept: '.xls,.xlsx',
  templateFileName: 'plantilla-desembolsos-por-pagar.xlsx',
  templateLinkText: 'Descargar plantilla',
  alertName: 'payable-disbursement-import',
  executeWarning: 'Asocia los auxiliares con RUT a la cuenta Desembolso por pagar y crea las fichas básicas confirmadas',
  searchLabel: 'Buscar por código, documento o nombre',
  masterAccountLabel: 'Cuenta maestra Desembolso por pagar',
  masterName: 'Desembolso por pagar',
  memberLabelPlural: 'desembolsos por pagar',
  api: PayableDisbursementImportService,
  parser: PayableDisbursementImportParserService,
  issueLabels: ACCOUNT_AUXILIARY_ISSUE_LABELS,
  bulkVerifyCodes: ['BROKEN_CHARACTERS', 'AUXILIARY_TO_CREATE'],
  bulkVerifyConfirm: {
    AUXILIARY_TO_CREATE: (items) => ({
      title: '¿Crear las fichas básicas?',
      message: `Se crearán ${items.length} fichas básicas, sin roles, con su documento y su código SIGAD. Ejemplos: ${items.slice(0, 3)
        .flatMap((i) => i.warnings.filter((w) => w.code === 'AUXILIARY_TO_CREATE' && !w.verified).map((w) => w.suggested)).join(' · ')}`,
      confirmText: 'Crear fichas',
    }),
  },
  columns: [
    { header: 'Código', widthClass: 'w-28', value: (i) => (i as AccountAuxiliaryItem).normalized.code ?? '' },
    { header: 'Documento', widthClass: 'w-44', value: (i) => documentText(i as AccountAuxiliaryItem) },
    { header: 'Nombre', value: (i) => (i as AccountAuxiliaryItem).normalized.name ?? '' },
  ],
  openItem: ({ dialog, companyId, sessionId, item, api, onChanged }) => {
    const data: AccountAuxiliaryItemDialogData = { companyId, sessionId, item: item as AccountAuxiliaryItem, api, onChanged };

    return dialog.open(AccountAuxiliaryItemPanelComponent, { panelClass: 'dialog-panel', width: '760px', maxWidth: '95vw', maxHeight: '92vh', data });
  },
};
