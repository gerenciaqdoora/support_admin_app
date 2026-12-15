import { ImportItem, ImportKind } from '@core/imports/import-kind';
import { INCOME_BOOK_ISSUE_LABELS } from '@core/imports/sigad-libro-ingresos-v1';
import { IncomeBookItem } from '@core/models/income-book-import.model';
import { TransferBookItem } from '@core/models/transfer-book-import.model';
import { IncomeBookImportService } from '@core/services/income-book-import.service';
import { IncomeBookParserService } from '@core/services/income-book-parser.service';
import { TransferBookAccountsPanelComponent } from '../transfer-book-import/transfer-book-accounts-panel/transfer-book-accounts-panel.component';
import { BookItemView, TransferBookItemPanelComponent } from '../transfer-book-import/transfer-book-item-panel/transfer-book-item-panel.component';
import { money } from '../transfer-book-import/transfer-book-import.utils';

/** Las filas de este paso son documentos de Tesorería: la pantalla común las entrega como `ImportItem` y aquí se leen como lo que son. */
const income = (item: ImportItem | TransferBookItem): IncomeBookItem => item as unknown as IncomeBookItem;

const OPERATION_TEXT: Record<'I' | 'E', string> = { I: 'Ingreso', E: 'Egreso' };
const operationOf = (item: ImportItem | TransferBookItem): string => {
  const type = income(item).normalized.treasury?.type;
  return type ? OPERATION_TEXT[type] : '';
};

/** Texto de la confirmación en bloque: cuántos documentos y qué se está dando por correcto. */
const confirmBlock = (what: string, confirmText: string) => (items: ImportItem[]) => ({
  title: `¿Confirmar ${what}?`,
  message: `Se confirmarán ${items.length} documentos con ${what}. Revise algunos antes de confirmar el resto.`,
  confirmText,
});

/** Modal de la fila: operación de Tesorería, medios de pago editables y previsualización del asiento. */
const incomeView = (api: IncomeBookImportService): BookItemView => ({
  title: (item) => `${operationOf(item) || 'Documento'} TCI ${item.normalized.number}`,
  typeLabel: 'Tesorería',
  originText: 'Crea la operación de Tesorería (medios de pago y aplicaciones) y su comprobante (origen Tesorería) con la fecha de SIGAD. Quedan importados e inmutables: el Portal Cliente los muestra en solo lectura.',
  issueLabels: INCOME_BOOK_ISSUE_LABELS,
  skipNotes: {
    already_imported: 'Ya importado: este número SIGAD ya existe en la empresa.',
    pending_verification: 'Traspaso de fondos entre cuentas de caja o banco: queda fuera hasta que el auditor decida su tratamiento.',
  },
  summary: (item) => {
    const t = income(item).normalized.treasury;
    return [
      { label: 'Operación', value: operationOf(item) || '—' },
      { label: 'Monto', value: money(t?.net ?? 0) },
      { label: 'Medios de pago', value: String(t?.payments.length ?? 0) },
      { label: 'Aplicaciones', value: String(t?.applications.length ?? 0) },
      { label: 'Glosa', value: item.normalized.gloss ?? '—' },
    ];
  },
  payments: {
    list: (item) => income(item).normalized.treasury?.payments ?? [],
    options: (companyId) => api.paymentDocuments(companyId),
  },
});

/** Paso 12: Libro de Ingresos de SIGAD. Una fila por documento; una sesión por mes. */
export const INCOME_BOOK_KIND: ImportKind = {
  key: 'income-book',
  title: 'Importar libro de ingresos',
  formatLabel: 'Formato SIGAD_LIBRO_INGRESOS_V1',
  uploadTitle: 'Arrastre el Libro de Ingresos de SIGAD de un mes (archivo LI, .xls o .xlsx)',
  uploadAccept: '.xls,.xlsx',
  templateFileName: 'plantilla-libro-ingresos.xlsx',
  templateLinkText: 'Descargar plantilla',
  alertName: 'income-book-import',
  executeWarning: 'Crea las operaciones de Tesorería confirmadas con su comprobante. Quedan importadas e inmutables: una corrección se registra con una reversa',
  searchLabel: 'Buscar por número SIGAD o glosa',
  memberLabelPlural: 'documentos',
  periodStep: true,
  api: IncomeBookImportService,
  parser: IncomeBookParserService,
  issueLabels: INCOME_BOOK_ISSUE_LABELS,
  bulkVerifyCodes: ['AUXILIARY_BY_RUT', 'AUXILIARY_BY_NAME', 'ACCOUNT_WITHOUT_AUXILIARY', 'COST_CENTER_IGNORED', 'COST_CENTER_NOT_APPLICABLE', 'BANK_CREDIT', 'TREASURY_DUPLICATE'],
  bulkVerifyConfirm: {
    AUXILIARY_BY_RUT: confirmBlock('auxiliares hallados por RUT', 'Confirmar auxiliares'),
    AUXILIARY_BY_NAME: confirmBlock('auxiliares hallados por nombre', 'Confirmar auxiliares'),
    ACCOUNT_WITHOUT_AUXILIARY: (items) => ({
      title: '¿Importar estas líneas sin auxiliar?',
      message: `Se confirmarán ${items.length} documentos cuyas cuentas no trabajan con auxiliar: esas líneas se importarán SIN auxiliar.`,
      confirmText: 'Importar sin auxiliar',
    }),
    COST_CENTER_IGNORED: confirmBlock('centros de costo que no se registran (la empresa no los usa)', 'Confirmar'),
    COST_CENTER_NOT_APPLICABLE: confirmBlock('centros de costo que no aplican a la cuenta', 'Confirmar'),
    BANK_CREDIT: confirmBlock('la caja o el banco al Haber (se importan como egreso de Tesorería)', 'Confirmar egresos'),
    TREASURY_DUPLICATE: confirmBlock('un posible duplicado en Tesorería (misma cuenta, fecha y monto)', 'No son duplicados'),
  },
  bulkVerifyLabels: {
    AUXILIARY_BY_RUT: 'Confirmar todos los auxiliares por RUT',
    AUXILIARY_BY_NAME: 'Confirmar todos los auxiliares por nombre',
    ACCOUNT_WITHOUT_AUXILIARY: 'Importar sin auxiliar todas las líneas de este filtro',
    BANK_CREDIT: 'Confirmar todos los egresos de este filtro',
  },
  columns: [
    { header: 'Fecha', widthClass: 'w-28', value: (i) => income(i).normalized.date ?? '' },
    { header: 'Nº SIGAD', widthClass: 'w-28', value: (i) => income(i).normalized.number },
    { header: 'Operación', widthClass: 'w-24', value: (i) => operationOf(i) },
    { header: 'Glosa', value: (i) => income(i).normalized.gloss ?? '' },
    { header: 'Líneas', widthClass: 'w-20', value: (i) => String(income(i).normalized.lines.length) },
    { header: 'Monto', widthClass: 'w-32', value: (i) => money(income(i).normalized.treasury?.net ?? income(i).normalized.totals?.debit ?? 0) },
  ],
  openItem: ({ dialog, companyId, sessionId, item, api, onChanged }) =>
    dialog.open(TransferBookItemPanelComponent, {
      panelClass: 'dialog-panel', width: '1100px', maxWidth: '96vw', maxHeight: '92vh',
      data: { companyId, sessionId, item: item as unknown as TransferBookItem, api: api as IncomeBookImportService, onChanged, view: incomeView(api as IncomeBookImportService) },
    }),
  headerActions: [{
    label: 'Cuentas del libro',
    open: ({ dialog, companyId, sessionId, api, onChanged }) =>
      dialog.open(TransferBookAccountsPanelComponent, {
        panelClass: 'dialog-panel', width: '1000px', maxWidth: '96vw', maxHeight: '92vh',
        data: { companyId, sessionId, api: api as IncomeBookImportService, onChanged, issueLabels: INCOME_BOOK_ISSUE_LABELS },
      }),
  }],
};
