import { SIGAD_CODES_ACTION } from './sigad-codes-panel/sigad-codes-action';
import { ImportItem, ImportKind } from '@core/imports/import-kind';
import { TRANSFER_BOOK_ISSUE_LABELS } from '@core/imports/sigad-libro-v1';
import { TransferBookItem } from '@core/models/transfer-book-import.model';
import { TransferBookImportService } from '@core/services/transfer-book-import.service';
import { TransferBookParserService } from '@core/services/transfer-book-parser.service';
import { TransferBookAccountsPanelComponent } from './transfer-book-accounts-panel/transfer-book-accounts-panel.component';
import { TransferBookItemPanelComponent } from './transfer-book-item-panel/transfer-book-item-panel.component';
import { money } from './transfer-book-import.utils';

/**
 * Las filas de este paso son comprobantes (no comparten forma con las de los demás pasos): la pantalla común las entrega como
 * `ImportItem` y aquí se leen como lo que son.
 */
const voucher = (item: ImportItem): TransferBookItem => item as unknown as TransferBookItem;

/** Texto de la confirmación en bloque: cuántos comprobantes y qué se está dando por correcto. */
const confirmBlock = (what: string, confirmText: string) => (items: ImportItem[]) => ({
  title: `¿Confirmar ${what}?`,
  message: `Se confirmarán ${items.length} comprobantes con ${what}. Los auxiliares quedan asociados a su cuenta; revise algunos antes de confirmar el resto.`,
  confirmText,
});

/** Paso 8: Libro de Traspasos de SIGAD. Una fila por comprobante; una sesión por mes. */
export const TRANSFER_BOOK_KIND: ImportKind = {
  key: 'transfer-book',
  title: 'Importar libro de traspasos',
  formatLabel: 'Formato SIGAD_LIBRO_V1',
  uploadTitle: 'Arrastre el Libro de Traspasos de SIGAD de un mes (.xls o .xlsx)',
  uploadAccept: '.xls,.xlsx',
  templateFileName: 'plantilla-libro-traspasos.xlsx',
  templateLinkText: 'Descargar plantilla',
  alertName: 'transfer-book-import',
  executeWarning: 'Genera los comprobantes de traspaso confirmados. Quedan importados e inmutables: una corrección se registra con una reversa',
  searchLabel: 'Buscar por número SIGAD o glosa',
  memberLabelPlural: 'comprobantes',
  periodStep: true,
  api: TransferBookImportService,
  parser: TransferBookParserService,
  issueLabels: TRANSFER_BOOK_ISSUE_LABELS,
  bulkVerifyCodes: ['AUXILIARY_BY_RUT', 'AUXILIARY_BY_NAME', 'ACCOUNT_WITHOUT_AUXILIARY', 'COST_CENTER_IGNORED', 'COST_CENTER_NOT_APPLICABLE'],
  bulkVerifyConfirm: {
    AUXILIARY_BY_RUT: confirmBlock('auxiliares hallados por RUT', 'Confirmar auxiliares'),
    AUXILIARY_BY_NAME: confirmBlock('auxiliares hallados por nombre', 'Confirmar auxiliares'),
    ACCOUNT_WITHOUT_AUXILIARY: (items) => ({
      title: '¿Importar estas líneas sin auxiliar?',
      message: `Se confirmarán ${items.length} comprobantes cuyas cuentas no trabajan con auxiliar: esas líneas se importarán SIN auxiliar, aunque el archivo traiga uno. Si prefiere conservarlo, configure antes la cuenta desde «Cuentas del libro».`,
      confirmText: 'Importar sin auxiliar',
    }),
    COST_CENTER_IGNORED: confirmBlock('centros de costo que no se registran (la empresa no los usa)', 'Confirmar'),
    COST_CENTER_NOT_APPLICABLE: confirmBlock('centros de costo que no aplican a la cuenta', 'Confirmar'),
  },
  bulkVerifyLabels: {
    AUXILIARY_BY_RUT: 'Confirmar todos los auxiliares por RUT',
    AUXILIARY_BY_NAME: 'Confirmar todos los auxiliares por nombre',
    ACCOUNT_WITHOUT_AUXILIARY: 'Importar sin auxiliar todas las líneas de este filtro',
  },
  columns: [
    { header: 'Fecha', widthClass: 'w-28', value: (i) => voucher(i).normalized.date ?? '' },
    { header: 'Nº SIGAD', widthClass: 'w-28', value: (i) => voucher(i).normalized.number },
    { header: 'Glosa', value: (i) => voucher(i).normalized.gloss ?? '' },
    { header: 'Líneas', widthClass: 'w-20', value: (i) => String(voucher(i).normalized.lines.length) },
    { header: 'Total', widthClass: 'w-32', value: (i) => money(voucher(i).normalized.totals?.debit ?? 0) },
  ],
  openItem: ({ dialog, companyId, sessionId, item, api, onChanged }) =>
    dialog.open(TransferBookItemPanelComponent, {
      panelClass: 'dialog-panel', width: '1100px', maxWidth: '96vw', maxHeight: '92vh',
      data: { companyId, sessionId, item: voucher(item), api: api as TransferBookImportService, onChanged },
    }),
  headerActions: [{
    label: 'Cuentas del libro',
    open: ({ dialog, companyId, sessionId, api, onChanged }) =>
      dialog.open(TransferBookAccountsPanelComponent, {
        panelClass: 'dialog-panel', width: '1000px', maxWidth: '96vw', maxHeight: '92vh',
        data: { companyId, sessionId, api: api as TransferBookImportService, onChanged },
      }),
  }, SIGAD_CODES_ACTION],
};
