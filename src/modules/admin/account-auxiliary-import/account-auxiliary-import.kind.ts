import { RutFormatPipe } from '@core/pipes/rut-format.pipe';
import { ACCOUNT_AUXILIARY_ISSUE_LABELS } from '@core/imports/cuenta-auxiliares-v1';
import { ImportKind } from '@core/imports/import-kind';
import { AccountAuxiliaryItem } from '@core/models/account-auxiliary-import.model';
import { AccountAuxiliaryImportService } from '@core/services/account-auxiliary-import.service';
import { AccountAuxiliaryParserService } from '@core/services/account-auxiliary-parser.service';
import { AccountAuxiliaryItemDialogData, AccountAuxiliaryItemPanelComponent } from './account-auxiliary-item-panel/account-auxiliary-item-panel.component';

const rutPipe = new RutFormatPipe();

/**
 * Documento tal como se muestra en la tabla: RUT con formato o pasaporte con su etiqueta. Si el archivo no trae documento,
 * se muestra el de la ficha existente que resuelve la fila.
 */
export const documentText = (item: AccountAuxiliaryItem): string => {
  const n = item.normalized;
  const rut = n.rut ?? n.matched?.rut ?? null;
  if (!rut) return '';
  const type = n.rut ? n.document_type : n.matched?.document_type;

  return type === '04' ? `Pasaporte ${rut}` : rutPipe.transform(rut);
};

export const ACCOUNT_AUXILIARY_KIND: ImportKind = {
  key: 'account-auxiliaries',
  title: 'Importar auxiliares por cuenta',
  formatLabel: 'Formato CUENTA_AUXILIARES_V1',
  uploadTitle: 'Arrastre el archivo de SIGAD de la cuenta (.xls o .xlsx)',
  uploadAccept: '.xls,.xlsx',
  templateFileName: 'plantilla-auxiliares-por-cuenta.xlsx',
  templateLinkText: 'Descargar plantilla',
  alertName: 'account-auxiliary-import',
  executeWarning: 'Asocia los auxiliares a la cuenta mayor y crea las fichas básicas confirmadas',
  searchLabel: 'Buscar por código, documento o nombre',
  memberLabelPlural: 'auxiliares',
  accountReviewStep: true,
  showImportedAccounts: true,
  api: AccountAuxiliaryImportService,
  parser: AccountAuxiliaryParserService,
  issueLabels: ACCOUNT_AUXILIARY_ISSUE_LABELS,
  bulkVerifyCodes: ['BROKEN_CHARACTERS', 'AUXILIARY_TO_CREATE'],
  groupDuplicateCodes: ['DOCUMENT_DUPLICATED'],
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
