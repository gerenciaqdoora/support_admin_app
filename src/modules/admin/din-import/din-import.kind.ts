import { ImportItem, ImportKind } from '@core/imports/import-kind';
import { DIN_ISSUE_LABELS } from '@core/imports/sigad-din-v1';
import { DinImportItem } from '@core/models/din-import.model';
import { DinImportService } from '@core/services/din-import.service';
import { DinParserService } from '@core/services/din-parser.service';
import { DinItemPanelComponent } from './din-item-panel/din-item-panel.component';

const din = (item: ImportItem): DinImportItem => item as unknown as DinImportItem;
const usd = (value: number | undefined) => (value ?? 0).toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ENGINE: Record<string, string> = { ok: 'Cuadra', rounding: 'Redondeo', differs: 'Difiere', error: 'Sin cálculo' };

/** Paso 14: DIN de SIGAD. Una fila por DIN; una sesión por mes de aceptación. Graba DIN aceptadas y de solo lectura. */
export const DIN_IMPORT_KIND: ImportKind = {
  key: 'din',
  title: 'Importar declaraciones de importación (DIN)',
  formatLabel: 'Formato SIGAD_DIN_V1',
  uploadTitle: 'Arrastre «Declaraciones Datos Generales» de SIGAD de un mes (.xls o .xlsx)',
  uploadAccept: '.xls,.xlsx',
  templateFileName: 'plantilla-din-sigad.xlsx',
  templateLinkText: 'Descargar plantilla',
  alertName: 'din-import',
  executeWarning: 'Graba las DIN confirmadas como aceptadas y de solo lectura, con los montos de SIGAD. Crea en los catálogos de la empresa los consignatarios, consignantes y transportistas que falten',
  searchLabel: 'Buscar por número de DIN, despacho SIGAD o consignatario',
  memberLabelPlural: 'DIN',
  memberFeminine: true,
  periodStep: true,
  batchSize: 50,
  companionFile: { title: 'Archivo de ítems (obligatorio)', accept: '.xls,.xlsx', hint: '«Declaraciones Datos Items DI» del mismo mes de aceptación.' },
  api: DinImportService,
  parser: DinParserService,
  issueLabels: DIN_ISSUE_LABELS,
  bulkVerifyCodes: ['STORAGE_WITHOUT_CODE', 'CLARIFICATION', 'CONSIGNEE_WITHOUT_ADDRESS'],
  bulkVerifyConfirm: {
    CONSIGNEE_WITHOUT_ADDRESS: (items) => ({
      title: '¿Crear los consignatarios sin dirección?',
      message: `${items.length} DIN tienen un consignatario que no existe en la empresa y el archivo no trae su dirección. Lo correcto es importarlos antes en el paso Consignatarios. Si confirma, se crearán sin dirección ni auxiliar contable y habrá que completarlos en el maestro antes de centralizar.`,
      confirmText: 'Crear sin dirección',
    }),
    STORAGE_WITHOUT_CODE: (items) => ({
      title: '¿Aceptar los almacenistas sin código?',
      message: `${items.length} DIN tienen un almacenista que no está en el catálogo: se grabará solo su nombre.`,
      confirmText: 'Aceptar',
    }),
    CLARIFICATION: (items) => ({
      title: '¿Confirmar las DIN con aclaración?',
      message: `${items.length} DIN tienen aclaración: se grabarán con los valores del archivo como vigentes.`,
      confirmText: 'Confirmar',
    }),
  },
  columns: [
    { header: 'DIN', widthClass: 'w-36', value: (i) => `${din(i).normalized.header.dispatch_number ?? ''}-${din(i).normalized.header.check_digit ?? ''}` },
    { header: 'Despacho SIGAD', widthClass: 'w-28', value: (i) => din(i).normalized.source.despacho },
    { header: 'Aceptación', widthClass: 'w-28', value: (i) => din(i).normalized.source.fecha_aceptacion ?? '' },
    { header: 'Consignatario', value: (i) => din(i).normalized.identification.consignee_name },
    { header: 'Ítems', widthClass: 'w-16', value: (i) => String(din(i).normalized.items.length) },
    { header: 'CIF US$', widthClass: 'w-28', value: (i) => usd(din(i).normalized.header.cif_value) },
    { header: 'Motor', widthClass: 'w-24', value: (i) => (din(i).result?.engine ? ENGINE[din(i).result!.engine.status] : '') },
  ],
  openItem: ({ dialog, companyId, sessionId, item, api, onChanged }) =>
    dialog.open(DinItemPanelComponent, {
      panelClass: 'dialog-panel', width: '1100px', maxWidth: '96vw', maxHeight: '92vh',
      data: { companyId, sessionId, item: din(item), api: api as DinImportService, onChanged },
    }),
  headerActions: [{
    label: 'Catálogos',
    open: ({ dialog, companyId, sessionId, api }) =>
      dialog.open(DinItemPanelComponent, {
        panelClass: 'dialog-panel', width: '800px', maxWidth: '96vw', maxHeight: '92vh',
        data: { companyId, sessionId, item: null, api: api as DinImportService, onChanged: () => undefined },
      }),
  }],
};
