import { SIGAD_CODES_ACTION } from '../transfer-book-import/sigad-codes-panel/sigad-codes-action';
import { ImportItem, ImportKind } from '@core/imports/import-kind';
import { SALE_BOOK_ISSUE_LABELS } from '@core/imports/sigad-libro-ventas-v1';
import { SaleBookItem } from '@core/models/sale-book-import.model';
import { TransferBookItem } from '@core/models/transfer-book-import.model';
import { SaleBookImportService } from '@core/services/sale-book-import.service';
import { SaleBookParserService } from '@core/services/sale-book-parser.service';
import { TransferBookAccountsPanelComponent } from '../transfer-book-import/transfer-book-accounts-panel/transfer-book-accounts-panel.component';
import { BookItemView, TransferBookItemPanelComponent } from '../transfer-book-import/transfer-book-item-panel/transfer-book-item-panel.component';
import { money } from '../transfer-book-import/transfer-book-import.utils';

/** Las filas de este paso son documentos de venta: la pantalla común las entrega como `ImportItem` y aquí se leen como lo que son. */
const sale = (item: ImportItem | TransferBookItem): SaleBookItem => item as unknown as SaleBookItem;

/** Texto de la confirmación en bloque: cuántos documentos y qué se está dando por correcto. */
const confirmBlock = (what: string, confirmText: string) => (items: ImportItem[]) => ({
  title: `¿Confirmar ${what}?`,
  message: `Se confirmarán ${items.length} documentos con ${what}. Revise algunos antes de confirmar el resto.`,
  confirmText,
});

/** Modal de la fila: cabecera de venta (cliente y totales) sobre la previsualización del asiento. */
const SALE_VIEW: BookItemView = {
  title: (item) => `Venta ${item.normalized.type} ${item.normalized.number}`,
  typeLabel: 'Libro de ventas',
  originText: 'Crea la venta y su comprobante (origen Libro de Ventas). Quedan importados e inmutables: una corrección se registra con una nota de crédito.',
  issueLabels: SALE_BOOK_ISSUE_LABELS,
  skipNotes: {
    already_imported: 'Ya importado: este documento SIGAD ya existe como venta en la empresa.',
    sale_exists: 'Ya existe en QdoorA: hay una venta contabilizada con el mismo tipo y folio.',
    pending_verification: 'Nota de cobro: queda pendiente de verificación y no se importa en esta versión.',
  },
  summary: (item) => {
    const n = sale(item).normalized;
    return [
      { label: 'Cliente', value: n.sale?.client_name ?? n.client_name ?? '—' },
      { label: 'Neto', value: money(n.sale?.net ?? 0) },
      { label: 'Exento', value: money(n.sale?.exempt ?? 0) },
      { label: 'IVA', value: money(n.sale?.vat ?? 0) },
      { label: 'Total', value: money(n.sale?.total ?? 0) },
    ];
  },
};

/** Paso 9: Libro de Ventas de SIGAD. Una fila por documento; una sesión por periodo tributario. */
export const SALE_BOOK_KIND: ImportKind = {
  key: 'sale-book',
  title: 'Importar libro de ventas',
  formatLabel: 'Formato SIGAD_LIBRO_VENTAS_V1',
  uploadTitle: 'Arrastre el Libro de Ventas de SIGAD de un periodo (.xls o .xlsx)',
  uploadAccept: '.xls,.xlsx',
  templateFileName: 'plantilla-libro-ventas.xlsx',
  templateLinkText: 'Descargar plantilla',
  alertName: 'sale-book-import',
  executeWarning: 'Crea las ventas confirmadas con su comprobante. Quedan importadas e inmutables: una corrección se registra con una nota de crédito',
  searchLabel: 'Buscar por folio o cliente',
  memberLabelPlural: 'documentos',
  periodStep: true,
  periodAnyMonth: true,
  api: SaleBookImportService,
  parser: SaleBookParserService,
  issueLabels: SALE_BOOK_ISSUE_LABELS,
  bulkVerifyCodes: ['CLIENT_BY_RUT', 'AUXILIARY_BY_NAME', 'ACCOUNT_WITHOUT_AUXILIARY', 'COST_CENTER_IGNORED', 'COST_CENTER_NOT_APPLICABLE'],
  bulkVerifyConfirm: {
    CLIENT_BY_RUT: confirmBlock('clientes hallados por RUT cuyo nombre no coincide con la ficha', 'Confirmar clientes'),
    AUXILIARY_BY_NAME: confirmBlock('auxiliares hallados por nombre', 'Confirmar auxiliares'),
    ACCOUNT_WITHOUT_AUXILIARY: (items) => ({
      title: '¿Importar estas líneas sin auxiliar?',
      message: `Se confirmarán ${items.length} documentos cuyas cuentas no trabajan con auxiliar: esas líneas se importarán SIN auxiliar.`,
      confirmText: 'Importar sin auxiliar',
    }),
    COST_CENTER_IGNORED: confirmBlock('centros de costo que no se registran (la empresa no los usa)', 'Confirmar'),
    COST_CENTER_NOT_APPLICABLE: confirmBlock('centros de costo que no aplican a la cuenta', 'Confirmar'),
  },
  bulkVerifyLabels: {
    CLIENT_BY_RUT: 'Confirmar todos los clientes por RUT',
    AUXILIARY_BY_NAME: 'Confirmar todos los auxiliares por nombre',
    ACCOUNT_WITHOUT_AUXILIARY: 'Importar sin auxiliar todas las líneas de este filtro',
  },
  columns: [
    { header: 'Fecha', widthClass: 'w-28', value: (i) => sale(i).normalized.date ?? '' },
    { header: 'Tipo', widthClass: 'w-20', value: (i) => sale(i).normalized.type },
    { header: 'Folio', widthClass: 'w-24', value: (i) => sale(i).normalized.number },
    { header: 'Cliente', value: (i) => sale(i).normalized.sale?.client_name ?? sale(i).normalized.client_name ?? '' },
    { header: 'Líneas', widthClass: 'w-20', value: (i) => String(sale(i).normalized.lines.length) },
    { header: 'Total', widthClass: 'w-32', value: (i) => money(sale(i).normalized.sale?.total ?? sale(i).normalized.totals?.debit ?? 0) },
  ],
  openItem: ({ dialog, companyId, sessionId, item, api, onChanged }) =>
    dialog.open(TransferBookItemPanelComponent, {
      panelClass: 'dialog-panel', width: '1100px', maxWidth: '96vw', maxHeight: '92vh',
      data: { companyId, sessionId, item: item as unknown as TransferBookItem, api: api as SaleBookImportService, onChanged, view: SALE_VIEW },
    }),
  headerActions: [{
    label: 'Cuentas del libro',
    open: ({ dialog, companyId, sessionId, api, onChanged }) => {
      const sales = api as SaleBookImportService;
      return dialog.open(TransferBookAccountsPanelComponent, {
        panelClass: 'dialog-panel', width: '1000px', maxWidth: '96vw', maxHeight: '92vh',
        data: {
          companyId, sessionId, api: sales, onChanged, issueLabels: SALE_BOOK_ISSUE_LABELS,
          defaultAuxiliary: (code: string, auxiliaryId: number) => sales.defaultAuxiliary(companyId, sessionId, code, auxiliaryId),
          associateClients: (code: string) => sales.associateClients(companyId, sessionId, code),
        },
      });
    },
  }, SIGAD_CODES_ACTION],
};
