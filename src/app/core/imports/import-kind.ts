import { ProviderToken } from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { ConsigneeImportItem, ParsedSigadFile } from '../models/consignee-import.model';
import { SupplierImportItem } from '../models/supplier-import.model';
import { AccountAuxiliaryItem } from '../models/account-auxiliary-import.model';
import { ImportSessionApi } from '../services/import-session-api';

export type ImportItem = ConsigneeImportItem | SupplierImportItem | AccountAuxiliaryItem;

/** Una columna de la tabla de trabajo: encabezado, ancho y valor de la fila. */
export interface ImportColumn {
  header: string;
  widthClass?: string;
  value: (item: ImportItem) => string;
}

/** Lector del archivo de una importación. */
export interface ImportFileParser {
  parse(file: File): Promise<ParsedSigadFile>;
  buildTemplateFile(): Blob;
  /** Si la importación admite un archivo complementario opcional: enriquece las filas leídas (o las deja sin él, con `null`). */
  withCompanion?(parsed: ParsedSigadFile, companion: File | null): Promise<ParsedSigadFile>;
}

/** Contexto con el que cada importación abre el diálogo propio de su fila. */
export interface ImportItemDialogContext {
  dialog: MatDialog;
  companyId: number;
  sessionId: number;
  item: ImportItem;
  /** API de la importación en curso: el diálogo la usa para guardar, omitir y restaurar. */
  api: ImportSessionApi<any, any>;
  onChanged: () => void;
}

/** Todo lo que cambia entre una importación masiva y otra: textos, API, lector de archivo, columnas y problemas. */
export interface ImportKind {
  key: string;
  title: string;
  formatLabel: string;
  uploadTitle: string;
  uploadAccept: string;
  templateFileName: string;
  templateLinkText: string;
  alertName: string;
  executeWarning: string;
  searchLabel: string;
  api: ProviderToken<ImportSessionApi<any, any>>;
  parser: ProviderToken<ImportFileParser>;
  issueLabels: Record<string, string>;
  columns: ImportColumn[];
  /** Abre el diálogo propio de la fila y devuelve su referencia. */
  openItem: (ctx: ImportItemDialogContext) => MatDialogRef<unknown>;
  /** Advertencias que la pantalla deja verificar en bloque al filtrar por ellas (p. ej. BROKEN_CHARACTERS). */
  bulkVerifyCodes?: string[];
  /** Rótulo del botón por código cuando «verificar» no es la palabra justa (p. ej. «Ya existe: confirme» → «Confirmar todas»). Por defecto: «Verificar todas las filas de este filtro». */
  bulkVerifyLabels?: Partial<Record<string, string>>;
  /** Errores de repetido (RUT_DUPLICATED, DOCUMENT_DUPLICATED) que la pantalla deja resolver en bloque como códigos alternativos de la misma ficha. */
  groupDuplicateCodes?: string[];
  /** Si es true, la pantalla de carga lista las cuentas ya importadas (y avisa si el archivo elegido ya se importó). */
  showImportedAccounts?: boolean;
  /** Si existe, la cabecera muestra la cuenta maestra con esta etiqueta y el aviso de diferencia con el archivo (proveedores). */
  masterAccountLabel?: string;
  /** Nombre de la cuenta maestra y plural del rol, para el aviso y el popup de reasignación. */
  masterName?: string;
  memberLabelPlural?: string;
  /** El plural es femenino («DIN detectadas»); por defecto, masculino («comprobantes detectados»). */
  memberFeminine?: boolean;
  /** Si es true, la cabecera deja asignar o cambiar la cuenta maestra desde el plan de la empresa (consignatarios: no hay archivo que la dicte). */
  masterAccountAssign?: boolean;
  /** Cuentas maestras adicionales (con su segmento de ruta) que la pantalla muestra y deja asignar; el texto sale de los requisitos (emisores: Retención 2ª Categoría). */
  extraMasterAccounts?: { categoryCode: string; path: string; hint: string; missingNote: string }[];
  /** Si existe, la pantalla ofrece las cuentas RCV por defecto de esa naturaleza (proveedores: compra). */
  rcvDefaultsOperation?: 'purchase' | 'sale';
  /** Si es true, antes de trabajar las filas la pantalla muestra el paso de verificación de la cuenta (auxiliares por cuenta). */
  accountReviewStep?: boolean;
  /** Si es true, antes de crear la sesión se elige el mes del archivo (libros de SIGAD: una sesión por mes, paso repetible). */
  periodStep?: boolean;
  /** Con `periodStep`: el periodo puede ser cualquier mes (libro de ventas: periodo tributario; cada documento conserva su fecha). Se propone el mes con más documentos. */
  periodAnyMonth?: boolean;
  /** Archivo complementario opcional que se lee solo en el navegador (libro de compras: el libro oficial de SIGAD para la fecha de emisión). */
  companionFile?: { title: string; accept: string; hint: string };
  /** Filas por lote al cargar la sesión (por defecto 500). Debe caber en el `max` de `rows` del FormRequest (DIN: cada fila trae sus ítems, la API acepta 100). */
  batchSize?: number;
  /** Acciones propias en la cabecera de la etapa de trabajo (p. ej. «Cuentas del libro»). */
  headerActions?: { label: string; open: (ctx: Omit<ImportItemDialogContext, 'item'>) => MatDialogRef<unknown> }[];
  /** Texto propio de la confirmación por código, cuando la advertencia no es una sugerencia original → sugerida (auxiliares por cuenta, desembolsos). */
  bulkVerifyConfirm?: Partial<Record<string, (items: ImportItem[]) => { title: string; message: string; confirmText: string }>>;
}
