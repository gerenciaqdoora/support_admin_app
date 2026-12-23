import { SIGAD_CODES_ACTION } from '../transfer-book-import/sigad-codes-panel/sigad-codes-action';
import { ImportItem, ImportKind } from '@core/imports/import-kind';
import { PURCHASE_BOOK_ISSUE_LABELS } from '@core/imports/sigad-libro-compras-v1';
import { EmissionSource, PurchaseBookItem, PurchaseBookItemEdit } from '@core/models/purchase-book-import.model';
import { TransferBookItem } from '@core/models/transfer-book-import.model';
import { PurchaseBookImportService } from '@core/services/purchase-book-import.service';
import { PurchaseBookParserService } from '@core/services/purchase-book-parser.service';
import { TransferBookAccountsPanelComponent } from '../transfer-book-import/transfer-book-accounts-panel/transfer-book-accounts-panel.component';
import { BookItemView, TransferBookItemPanelComponent } from '../transfer-book-import/transfer-book-item-panel/transfer-book-item-panel.component';
import { money } from '../transfer-book-import/transfer-book-import.utils';

/** Las filas de este paso son documentos de compra: la pantalla común las entrega como `ImportItem` y aquí se leen como lo que son. */
const purchase = (item: ImportItem | TransferBookItem): PurchaseBookItem => item as unknown as PurchaseBookItem;

const SOURCE_TEXT: Record<EmissionSource, string> = { book: 'Libro SIGAD', assumed: 'Sin libro', chosen: 'Corregida' };

/** Emisión que se registrará y de dónde salió (la calcula el servidor). */
const emissionOf = (item: ImportItem | TransferBookItem): { date: string; source: string } => {
  const p = purchase(item).normalized.purchase;
  return { date: p?.emission_date ?? '', source: p?.emission_source ? SOURCE_TEXT[p.emission_source] : '' };
};

/** Texto de la confirmación en bloque: cuántos documentos y qué se está dando por correcto. */
const confirmBlock = (what: string, confirmText: string) => (items: ImportItem[]) => ({
  title: `¿Confirmar ${what}?`,
  message: `Se confirmarán ${items.length} documentos con ${what}. Revise algunos antes de confirmar el resto.`,
  confirmText,
});

/** Modal de la fila: cabecera de compra (proveedor, totales y emisión editable) sobre la previsualización del asiento. */
const PURCHASE_VIEW: BookItemView = {
  title: (item) => `Compra ${item.normalized.type} ${purchase(item).normalized.document_number ?? ''} · Nº SIGAD ${item.normalized.number}`,
  typeLabel: 'Libro de compras',
  originText: 'Crea la compra y su comprobante (origen Libro de Compras) con la fecha contable de SIGAD. Quedan importados e inmutables: una corrección se registra con una nota de crédito.',
  issueLabels: PURCHASE_BOOK_ISSUE_LABELS,
  skipNotes: {
    already_imported: 'Ya importado: este Número SIGAD ya existe como compra en la empresa.',
    purchase_exists: 'Ya existe en QdoorA: hay una compra contabilizada con el mismo tipo, folio y proveedor.',
  },
  summary: (item) => {
    const n = purchase(item).normalized;
    return [
      { label: 'Proveedor', value: n.purchase?.provider_name ?? n.provider_name ?? '—' },
      { label: 'Neto', value: money(n.purchase?.net ?? 0) },
      { label: 'Exento', value: money(n.purchase?.exempt ?? 0) },
      { label: 'IVA', value: money(n.purchase?.vat ?? 0) },
      { label: 'Otros imp.', value: money(n.purchase?.other_tax ?? 0) },
      { label: 'Total', value: money(n.purchase?.total ?? 0) },
      { label: 'Activo fijo', value: n.purchase?.fixed_asset ? 'Sí' : 'No' },
    ];
  },
  headerDate: {
    label: 'Fecha de emisión',
    value: (item) => emissionOf(item).date || null,
    source: (item) => `Fuente: ${emissionOf(item).source || '—'} · fecha contable ${item.normalized.date ?? '—'}`,
    edit: (date): PurchaseBookItemEdit => ({ lines: [], chosen_emission_date: date }),
  },
};

/** Paso 10: Libro de Compras de SIGAD. Una fila por documento; una sesión por mes. */
export const PURCHASE_BOOK_KIND: ImportKind = {
  key: 'purchase-book',
  title: 'Importar libro de compras',
  formatLabel: 'Formato SIGAD_LIBRO_COMPRAS_V1',
  uploadTitle: 'Arrastre el Libro de Compras de SIGAD de un mes (archivo LC, .xls o .xlsx)',
  uploadAccept: '.xls,.xlsx',
  templateFileName: 'plantilla-libro-compras.xlsx',
  templateLinkText: 'Descargar plantilla',
  alertName: 'purchase-book-import',
  executeWarning: 'Crea las compras confirmadas con su comprobante. Quedan importadas e inmutables: una corrección se registra con una nota de crédito',
  searchLabel: 'Buscar por folio, Número SIGAD o proveedor',
  memberLabelPlural: 'documentos',
  periodStep: true,
  companionFile: {
    title: 'Opcional: arrastre el libro de compras de SIGAD (.xls o .xlsx)',
    accept: '.xls,.xlsx',
    hint: 'Propone la fecha de emisión de cada documento. Se lee solo en este navegador y no se guarda. Sin él, se usa la fecha contable y debe confirmarse.',
  },
  api: PurchaseBookImportService,
  parser: PurchaseBookParserService,
  issueLabels: PURCHASE_BOOK_ISSUE_LABELS,
  bulkVerifyCodes: ['EMISSION_OTHER_MONTH', 'EMISSION_ASSUMED', 'PROVIDER_BY_RUT', 'AFFECTED_EXEMPT', 'OTHER_TAX_IN_EXPENSE', 'VAT_MISMATCH',
    'AUXILIARY_BY_NAME', 'ACCOUNT_WITHOUT_AUXILIARY', 'COST_CENTER_IGNORED', 'COST_CENTER_NOT_APPLICABLE'],
  bulkVerifyConfirm: {
    EMISSION_OTHER_MONTH: confirmBlock('fecha de emisión del libro de SIGAD en un mes distinto al contable', 'Confirmar fechas'),
    EMISSION_ASSUMED: confirmBlock('fecha de emisión supuesta igual a la fecha contable', 'Confirmar fechas'),
    PROVIDER_BY_RUT: confirmBlock('proveedores hallados por RUT cuyo nombre no coincide con la ficha', 'Confirmar proveedores'),
    AFFECTED_EXEMPT: confirmBlock('documentos afecto exento cuyo asiento lleva IVA a crédito', 'Confirmar'),
    OTHER_TAX_IN_EXPENSE: confirmBlock('otros impuestos incluidos en el gasto', 'Confirmar'),
    VAT_MISMATCH: confirmBlock('IVA distinto del 19 % de la base', 'Confirmar'),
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
    EMISSION_OTHER_MONTH: 'Confirmar todas las fechas de emisión de este filtro',
    EMISSION_ASSUMED: 'Confirmar todas las fechas supuestas de este filtro',
    PROVIDER_BY_RUT: 'Confirmar todos los proveedores por RUT',
    ACCOUNT_WITHOUT_AUXILIARY: 'Importar sin auxiliar todas las líneas de este filtro',
  },
  columns: [
    { header: 'Fecha', widthClass: 'w-28', value: (i) => purchase(i).normalized.date ?? '' },
    { header: 'Emisión', widthClass: 'w-44', value: (i) => { const e = emissionOf(i); return e.date ? `${e.date} · ${e.source}` : ''; } },
    { header: 'Tipo', widthClass: 'w-20', value: (i) => purchase(i).normalized.type },
    { header: 'Folio', widthClass: 'w-24', value: (i) => purchase(i).normalized.document_number ?? '' },
    { header: 'Número SIGAD', widthClass: 'w-28', value: (i) => purchase(i).normalized.number },
    { header: 'Proveedor', value: (i) => purchase(i).normalized.purchase?.provider_name ?? purchase(i).normalized.provider_name ?? '' },
    { header: 'Líneas', widthClass: 'w-20', value: (i) => String(purchase(i).normalized.lines.length) },
    { header: 'Total', widthClass: 'w-32', value: (i) => money(purchase(i).normalized.purchase?.total ?? purchase(i).normalized.totals?.debit ?? 0) },
  ],
  openItem: ({ dialog, companyId, sessionId, item, api, onChanged }) =>
    dialog.open(TransferBookItemPanelComponent, {
      panelClass: 'dialog-panel', width: '1100px', maxWidth: '96vw', maxHeight: '92vh',
      data: { companyId, sessionId, item: item as unknown as TransferBookItem, api: api as PurchaseBookImportService, onChanged, view: PURCHASE_VIEW },
    }),
  headerActions: [{
    label: 'Cuentas del libro',
    open: ({ dialog, companyId, sessionId, api, onChanged }) => {
      const purchases = api as PurchaseBookImportService;
      return dialog.open(TransferBookAccountsPanelComponent, {
        panelClass: 'dialog-panel', width: '1000px', maxWidth: '96vw', maxHeight: '92vh',
        data: {
          companyId, sessionId, api: purchases, onChanged, issueLabels: PURCHASE_BOOK_ISSUE_LABELS,
          defaultAuxiliary: (code: string, auxiliaryId: number) => purchases.defaultAuxiliary(companyId, sessionId, code, auxiliaryId),
          associateProviders: (code: string) => purchases.associateProviders(companyId, sessionId, code),
        },
      });
    },
  }, SIGAD_CODES_ACTION],
};
