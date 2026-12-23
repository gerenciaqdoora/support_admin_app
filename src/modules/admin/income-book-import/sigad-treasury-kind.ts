import { SIGAD_CODES_ACTION } from '../transfer-book-import/sigad-codes-panel/sigad-codes-action';
import { ProviderToken } from '@angular/core';
import { ImportFileParser, ImportItem, ImportKind } from '@core/imports/import-kind';
import { IncomeBookItem } from '@core/models/income-book-import.model';
import { TransferBookItem } from '@core/models/transfer-book-import.model';
import { IncomeBookImportService } from '@core/services/income-book-import.service';
import { TransferBookAccountsPanelComponent } from '../transfer-book-import/transfer-book-accounts-panel/transfer-book-accounts-panel.component';
import { BookItemView, TransferBookItemPanelComponent } from '../transfer-book-import/transfer-book-item-panel/transfer-book-item-panel.component';
import { money } from '../transfer-book-import/transfer-book-import.utils';

/** Lo que cambia entre los libros de Tesorería de SIGAD (ingresos TCI, egresos TCE) sobre la misma pantalla. */
export interface SigadTreasuryKindConfig {
  key: string; sigadType: string; bookName: string; formatCode: string; filePrefix: string; alertName: string; templateFileName: string;
  issueLabels: Record<string, string>;
  /** Advertencia del lado contrario: BANK_CREDIT (ingresos → egreso) o BANK_DEBIT (egresos → ingreso). */
  oppositeCode: 'BANK_CREDIT' | 'BANK_DEBIT';
  oppositeConfirm: { what: string; confirmText: string; label: string };
  pendingNote: string;
  api: ProviderToken<IncomeBookImportService>;
  parser: ProviderToken<ImportFileParser>;
}

/** Las filas de estos pasos son documentos de Tesorería: la pantalla común las entrega como `ImportItem` y aquí se leen como lo que son. */
const treasury = (item: ImportItem | TransferBookItem): IncomeBookItem => item as unknown as IncomeBookItem;

const OPERATION_TEXT: Record<'I' | 'E', string> = { I: 'Ingreso', E: 'Egreso' };
const operationOf = (item: ImportItem | TransferBookItem): string => {
  const type = treasury(item).normalized.treasury?.type;
  return type ? OPERATION_TEXT[type] : '';
};

/** Texto de la confirmación en bloque: cuántos documentos y qué se está dando por correcto. */
const confirmBlock = (what: string, confirmText: string) => (items: ImportItem[]) => ({
  title: `¿Confirmar ${what}?`,
  message: `Se confirmarán ${items.length} documentos con ${what}. Revise algunos antes de confirmar el resto.`,
  confirmText,
});

/** Paso de un libro de Tesorería de SIGAD: una fila por documento, una sesión por mes, modal con medios de pago editables. */
export function sigadTreasuryKind(cfg: SigadTreasuryKindConfig): ImportKind {
  const view = (api: IncomeBookImportService): BookItemView => ({
    title: (item) => `${operationOf(item) || 'Documento'} ${cfg.sigadType} ${item.normalized.number}`,
    typeLabel: 'Tesorería',
    originText: 'Crea la operación de Tesorería (medios de pago y aplicaciones) y su comprobante (origen Tesorería) con la fecha de SIGAD. Quedan importados e inmutables: el Portal Cliente los muestra en solo lectura.',
    issueLabels: cfg.issueLabels,
    skipNotes: {
      already_imported: 'Ya importado: este número SIGAD ya existe en la empresa.',
      pending_verification: cfg.pendingNote,
    },
    summary: (item) => {
      const t = treasury(item).normalized.treasury;
      return [
        { label: 'Operación', value: operationOf(item) || '—' },
        { label: 'Monto', value: money(t?.net ?? 0) },
        { label: 'Medios de pago', value: String(t?.payments.length ?? 0) },
        { label: 'Aplicaciones', value: String(t?.applications.length ?? 0) },
        { label: 'Glosa', value: item.normalized.gloss ?? '—' },
      ];
    },
    payments: {
      list: (item) => treasury(item).normalized.treasury?.payments ?? [],
      options: (companyId) => api.paymentDocuments(companyId),
    },
  });

  return {
    key: cfg.key,
    title: `Importar ${cfg.bookName.toLowerCase()}`,
    formatLabel: `Formato ${cfg.formatCode}`,
    uploadTitle: `Arrastre el ${cfg.bookName} de SIGAD de un mes (archivo ${cfg.filePrefix}, .xls o .xlsx)`,
    uploadAccept: '.xls,.xlsx',
    templateFileName: cfg.templateFileName,
    templateLinkText: 'Descargar plantilla',
    alertName: cfg.alertName,
    executeWarning: 'Crea las operaciones de Tesorería confirmadas con su comprobante. Quedan importadas e inmutables: una corrección se registra con una reversa',
    searchLabel: 'Buscar por número SIGAD o glosa',
    memberLabelPlural: 'documentos',
    periodStep: true,
    api: cfg.api,
    parser: cfg.parser,
    issueLabels: cfg.issueLabels,
    bulkVerifyCodes: ['AUXILIARY_BY_RUT', 'AUXILIARY_BY_NAME', 'ACCOUNT_WITHOUT_AUXILIARY', 'COST_CENTER_IGNORED', 'COST_CENTER_NOT_APPLICABLE', cfg.oppositeCode, 'TREASURY_DUPLICATE'],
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
      [cfg.oppositeCode]: confirmBlock(cfg.oppositeConfirm.what, cfg.oppositeConfirm.confirmText),
      TREASURY_DUPLICATE: confirmBlock('un posible duplicado en Tesorería (misma cuenta, fecha y monto)', 'No son duplicados'),
    },
    bulkVerifyLabels: {
      AUXILIARY_BY_RUT: 'Confirmar todos los auxiliares por RUT',
      AUXILIARY_BY_NAME: 'Confirmar todos los auxiliares por nombre',
      ACCOUNT_WITHOUT_AUXILIARY: 'Importar sin auxiliar todas las líneas de este filtro',
      [cfg.oppositeCode]: cfg.oppositeConfirm.label,
    },
    columns: [
      { header: 'Fecha', widthClass: 'w-28', value: (i) => treasury(i).normalized.date ?? '' },
      { header: 'Nº SIGAD', widthClass: 'w-28', value: (i) => treasury(i).normalized.number },
      { header: 'Operación', widthClass: 'w-24', value: (i) => operationOf(i) },
      { header: 'Glosa', value: (i) => treasury(i).normalized.gloss ?? '' },
      { header: 'Líneas', widthClass: 'w-20', value: (i) => String(treasury(i).normalized.lines.length) },
      { header: 'Monto', widthClass: 'w-32', value: (i) => money(treasury(i).normalized.treasury?.net ?? treasury(i).normalized.totals?.debit ?? 0) },
    ],
    openItem: ({ dialog, companyId, sessionId, item, api, onChanged }) =>
      dialog.open(TransferBookItemPanelComponent, {
        panelClass: 'dialog-panel', width: '1100px', maxWidth: '96vw', maxHeight: '92vh',
        data: { companyId, sessionId, item: item as unknown as TransferBookItem, api: api as IncomeBookImportService, onChanged, view: view(api as IncomeBookImportService) },
      }),
    headerActions: [{
      label: 'Cuentas del libro',
      open: ({ dialog, companyId, sessionId, api, onChanged }) =>
        dialog.open(TransferBookAccountsPanelComponent, {
          panelClass: 'dialog-panel', width: '1000px', maxWidth: '96vw', maxHeight: '92vh',
          data: { companyId, sessionId, api: api as IncomeBookImportService, onChanged, issueLabels: cfg.issueLabels },
        }),
    }, SIGAD_CODES_ACTION],
  };
}
