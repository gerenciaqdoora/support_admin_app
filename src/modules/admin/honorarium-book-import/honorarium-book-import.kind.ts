import { SIGAD_CODES_ACTION } from '../transfer-book-import/sigad-codes-panel/sigad-codes-action';
import { ImportItem, ImportKind } from '@core/imports/import-kind';
import { HONORARIUM_BOOK_ISSUE_LABELS } from '@core/imports/sigad-libro-honorarios-v1';
import { HonorariumBookItem, HonorariumBookItemEdit, HonorariumEmissionSource } from '@core/models/honorarium-book-import.model';
import { TransferBookItem } from '@core/models/transfer-book-import.model';
import { HonorariumBookImportService } from '@core/services/honorarium-book-import.service';
import { HonorariumBookParserService } from '@core/services/honorarium-book-parser.service';
import { TransferBookAccountsPanelComponent } from '../transfer-book-import/transfer-book-accounts-panel/transfer-book-accounts-panel.component';
import { BookItemView, TransferBookItemPanelComponent } from '../transfer-book-import/transfer-book-item-panel/transfer-book-item-panel.component';
import { money } from '../transfer-book-import/transfer-book-import.utils';

/** Las filas de este paso son boletas de honorarios: la pantalla común las entrega como `ImportItem` y aquí se leen como lo que son. */
const slipItem = (item: ImportItem | TransferBookItem): HonorariumBookItem => item as unknown as HonorariumBookItem;

const SOURCE_TEXT: Record<HonorariumEmissionSource, string> = { assumed: 'Fecha del libro', chosen: 'Corregida' };

/** Emisión que se registrará y de dónde salió (la calcula el servidor). */
const emissionOf = (item: ImportItem | TransferBookItem): { date: string; source: string } => {
  const s = slipItem(item).normalized.slip;
  return { date: s?.emission_date ?? '', source: s?.emission_source ? SOURCE_TEXT[s.emission_source] : '' };
};

/** Texto de la confirmación en bloque: cuántos documentos y qué se está dando por correcto. */
const confirmBlock = (what: string, confirmText: string) => (items: ImportItem[]) => ({
  title: `¿Confirmar ${what}?`,
  message: `Se confirmarán ${items.length} documentos con ${what}. Revise algunos antes de confirmar el resto.`,
  confirmText,
});

/** Modal de la fila: cabecera de boleta (prestador, totales y emisión editable) sobre la previsualización del asiento. */
const HONORARIUM_VIEW: BookItemView = {
  title: (item) => `Boleta ${item.normalized.type} ${slipItem(item).normalized.document_number ?? ''} · Nº SIGAD ${item.normalized.number}`,
  typeLabel: 'Libro de honorarios',
  originText: 'Crea la boleta de honorarios y su comprobante (origen Boleta de honorarios) con la fecha del libro de SIGAD. Quedan importados e inmutables: una corrección se registra con una reversa.',
  issueLabels: HONORARIUM_BOOK_ISSUE_LABELS,
  skipNotes: {
    already_imported: 'Ya importado: este Número SIGAD ya existe como boleta en la empresa.',
    slip_exists: 'Ya existe en QdoorA: hay una boleta contabilizada con el mismo tipo, folio y prestador.',
    pending_verification: 'Boleta de prestación de servicios de terceros (TCBHT): queda pendiente de verificación y no se importa en esta versión.',
  },
  summary: (item) => {
    const n = slipItem(item).normalized;
    return [
      { label: 'Prestador', value: n.slip?.issuer_name ?? n.issuer_name ?? '—' },
      { label: 'Bruto', value: money(n.slip?.gross ?? 0) },
      { label: 'Retención', value: money(n.slip?.retention ?? 0) },
      { label: 'Tasa', value: `${n.slip?.rete_rate ?? 0} %` },
      { label: 'Líquido', value: money(n.slip?.net ?? 0) },
    ];
  },
  headerDate: {
    label: 'Fecha de emisión',
    value: (item) => emissionOf(item).date || null,
    source: (item) => {
      const slip = slipItem(item).normalized.slip;
      const bookDate = item.normalized.date ?? '—';
      return slip?.emission_source === 'chosen'
        ? `Fecha corregida por Soporte. El comprobante conserva la fecha del libro (${bookDate}).`
        : `SIGAD no trae la fecha de emisión: se usará la fecha del libro (${bookDate}). Si la boleta se emitió otro día, cámbiela aquí; si no, déjela así.`;
    },
    edit: (date): HonorariumBookItemEdit => ({ lines: [], chosen_emission_date: date }),
  },
};

/** Paso 11: Libro de Honorarios de SIGAD. Una fila por documento; una sesión por mes. */
export const HONORARIUM_BOOK_KIND: ImportKind = {
  key: 'honorarium-book',
  title: 'Importar libro de honorarios',
  formatLabel: 'Formato SIGAD_LIBRO_HONORARIOS_V1',
  uploadTitle: 'Arrastre el Libro de Honorarios de SIGAD de un mes (archivo LH, .xls o .xlsx)',
  uploadAccept: '.xls,.xlsx',
  templateFileName: 'plantilla-libro-honorarios.xlsx',
  templateLinkText: 'Descargar plantilla',
  alertName: 'honorarium-book-import',
  executeWarning: 'Crea las boletas confirmadas con su comprobante. Quedan importadas e inmutables: una corrección se registra con una reversa',
  searchLabel: 'Buscar por folio, Número SIGAD o prestador',
  memberLabelPlural: 'documentos',
  periodStep: true,
  api: HonorariumBookImportService,
  parser: HonorariumBookParserService,
  issueLabels: HONORARIUM_BOOK_ISSUE_LABELS,
  bulkVerifyCodes: ['ISSUER_BY_RUT', 'ISSUER_CODE_MISMATCH', 'NO_RETENTION', 'RETENTION_RATE_ATYPICAL',
    'AUXILIARY_BY_NAME', 'ACCOUNT_WITHOUT_AUXILIARY', 'COST_CENTER_IGNORED', 'COST_CENTER_NOT_APPLICABLE'],
  bulkVerifyConfirm: {
    ISSUER_BY_RUT: confirmBlock('prestadores hallados por RUT cuyo nombre no coincide con la ficha', 'Confirmar prestadores'),
    ISSUER_CODE_MISMATCH: confirmBlock('prestadores cuyo código SIGAD corresponde a otro auxiliar de la cuenta', 'Confirmar prestadores'),
    NO_RETENTION: confirmBlock('boletas sin retención de segunda categoría', 'Confirmar'),
    RETENTION_RATE_ATYPICAL: confirmBlock('tasas de retención distintas de las que la empresa ya usó este año', 'Confirmar'),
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
    ISSUER_BY_RUT: 'Confirmar todos los prestadores por RUT',
    NO_RETENTION: 'Confirmar todas las boletas sin retención de este filtro',
    ACCOUNT_WITHOUT_AUXILIARY: 'Importar sin auxiliar todas las líneas de este filtro',
  },
  columns: [
    { header: 'Fecha', widthClass: 'w-28', value: (i) => slipItem(i).normalized.date ?? '' },
    { header: 'Emisión', widthClass: 'w-44', value: (i) => { const e = emissionOf(i); return e.date ? `${e.date} · ${e.source}` : ''; } },
    { header: 'Tipo', widthClass: 'w-20', value: (i) => slipItem(i).normalized.type },
    { header: 'Folio', widthClass: 'w-24', value: (i) => slipItem(i).normalized.document_number ?? '' },
    { header: 'Número SIGAD', widthClass: 'w-28', value: (i) => slipItem(i).normalized.number },
    { header: 'Prestador', value: (i) => slipItem(i).normalized.slip?.issuer_name ?? slipItem(i).normalized.issuer_name ?? '' },
    { header: 'Bruto', widthClass: 'w-28', value: (i) => money(slipItem(i).normalized.slip?.gross ?? 0) },
    { header: 'Retención', widthClass: 'w-28', value: (i) => money(slipItem(i).normalized.slip?.retention ?? 0) },
    { header: 'Líquido', widthClass: 'w-28', value: (i) => money(slipItem(i).normalized.slip?.net ?? slipItem(i).normalized.totals?.credit ?? 0) },
  ],
  openItem: ({ dialog, companyId, sessionId, item, api, onChanged }) =>
    dialog.open(TransferBookItemPanelComponent, {
      panelClass: 'dialog-panel', width: '1100px', maxWidth: '96vw', maxHeight: '92vh',
      data: { companyId, sessionId, item: item as unknown as TransferBookItem, api: api as HonorariumBookImportService, onChanged, view: HONORARIUM_VIEW },
    }),
  headerActions: [{
    label: 'Cuentas del libro',
    open: ({ dialog, companyId, sessionId, api, onChanged }) => {
      const honorarium = api as HonorariumBookImportService;
      return dialog.open(TransferBookAccountsPanelComponent, {
        panelClass: 'dialog-panel', width: '1000px', maxWidth: '96vw', maxHeight: '92vh',
        data: {
          companyId, sessionId, api: honorarium, onChanged, issueLabels: HONORARIUM_BOOK_ISSUE_LABELS,
          defaultAuxiliary: (code: string, auxiliaryId: number) => honorarium.defaultAuxiliary(companyId, sessionId, code, auxiliaryId),
          associateIssuers: (code: string) => honorarium.associateIssuers(companyId, sessionId, code),
        },
      });
    },
  }, SIGAD_CODES_ACTION],
};
