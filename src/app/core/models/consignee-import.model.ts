import type { ImportReimport } from '../imports/reimport';
import type { AccountCheck } from './supplier-import.model';
import type { AlternateHint, AlternateTargetInfo, ImportResolution } from './import-alternate.model';

export type ImportItemStatus = 'pending' | 'edited' | 'ready' | 'skipped' | 'imported' | 'failed';
export type ImportSessionStatus = 'initialized' | 'in_progress' | 'processing' | 'paused' | 'completed' | 'aborted' | 'error';
export type SkipReason = 'inactive' | 'already_consignee' | 'branch_discarded' | 'manual';

export interface ImportIssue { code: string; field: string | null; message: string; /** Destino propuesto para marcar la fila como «misma ficha» (código alternativo). */ alternate?: AlternateHint; }
export interface ImportWarning extends ImportIssue {
  level: 'warning'; original: string; suggested: string;
  /** Caracteres dañados que no se pudieron deducir: no se verifica, se corrige editando la fila. */
  needs_edit?: boolean;
  verified: boolean; verified_by: number | null; verified_at: string | null; bulk: boolean;
}
export interface ImportInfo {
  code: string; level: 'info'; field: null; message: string;
  /** ALTERNATE_CODE: a qué fila o ficha se agrega el código. */
  target?: AlternateTargetInfo;
  /** SIMILAR_NAME: fichas de concepto con un nombre parecido. */
  candidates?: { id: number; name: string; kind: 'RUT' | 'CONCEPT' }[];
}

export interface LegalRepresentativeRow { kind: 'IMPO' | 'EXPO'; name: string; rut: string; email: string | null; is_default: boolean; }

export interface NormalizedConsignee {
  document_code: '03' | '04'; document_number: string | null; person_type: 'JURIDICA' | 'NATURAL';
  name: string; address: string; municipality_id: number | null;
  email: string | null; phone: string | null; giro: string | null;
  legal_representatives: LegalRepresentativeRow[];
  external_code: string | null;
  /** «Misma ficha» (sucursal que conserva su código). Lo sella el servidor; se reenvía tal cual al guardar. */
  resolution?: ImportResolution | null;
}

export interface ConsigneeImportItem {
  id: number; row_number: number; status: ImportItemStatus;
  original: Record<string, string | null>; normalized: NormalizedConsignee;
  errors: ImportIssue[]; warnings: ImportWarning[]; infos: ImportInfo[];
  branch: { group_key: string; size: number; chosen: boolean } | null;
  skip_reason: SkipReason | null;
  result: { consignee_id: number; third_company_id: number; auxiliary: 'created' | 'linked' } | null;
  failure_message: string | null; updated_by: number | null;
}

export interface ConsigneeImportSession {
  /** Solo los libros de SIGAD: mes (AAAA-MM) de la sesión. */
  period?: string | null;
  id: number; status: ImportSessionStatus; file_name: string | null; total_rows: number | null; format_code: string;
  created_at: string; user_name: string | null;
  counts: Partial<Record<ImportItemStatus, number>>; issues: Record<string, number>;
  has_backup: { original: boolean; snapshot: boolean };
  /** Cuándo se finalizó por primera vez (pausa reanudable); no se borra al reanudar. */
  finalized_at: string | null;
  /** Importadas, incluidas las que la purga de 30 días ya borró de la base. */
  imported_total: number;
  /** Filas sin importar (pendientes, en revisión, listas, fallidas y omitidas): lo que queda por retomar. */
  pending_rows: number;
  has_imports: boolean;
  /** Solo se cancela mientras no se haya importado ninguna fila. */
  can_cancel: boolean;
  can_resume: boolean;
  /** Pausada y sin actividad por más de 180 días: Soporte debe reanudarla o cerrarla definitivamente (no se borra nada solo). */
  review_due: boolean;
  inactive_days: number | null;
  /** Pausada con filas importadas: se puede cerrar definitivamente (descarta lo pendiente, queda en el respaldo). */
  can_close: boolean;
  /** Aún no se ejecutó nunca: la primera ejecución pide confirmar que la sesión queda definitiva. */
  first_execution: boolean;
  /** Sesión completada con otro tipo de auxiliar que el que exige hoy la maestra: se puede abrir una nueva. */
  reimport?: ImportReimport | null;
  /** Solo lo trae la importación de proveedores: cuenta maestra frente a la cuenta mayor del archivo. */
  account_check?: AccountCheck;
  /** Solo la importación de auxiliares por cuenta: verificación de la cuenta frente al archivo (paso intermedio). */
  account_review?: import('./account-auxiliary-import.model').AccountReview | null;
}

export interface ConsigneeImportRequirements {
  ready: boolean;
  modules: { aduana: boolean; contabilidad: boolean; account_plan: boolean };
  client_account: { code: string; name: string; node_type: string; display_code: string } | null;
  /** Misma cuenta que `client_account`, con el nombre común a todas las importaciones por rol. */
  role_account: { code: string; name: string; node_type: string; display_code: string } | null;
  blockers: { code: string; message: string }[];
}

export interface ConsigneeImportProgress { status: ImportSessionStatus; total: number; counts: Partial<Record<ImportItemStatus, number>>; }

/** Resultado del reintento masivo de filas fallidas. */
export interface RetryFailedResult { retried: number; ready: number; still_blocked: number; }

/** Resultado de la omisión en bloque de filas. */
export interface SkipItemsResult { skipped: number; }

/** Resultado de finalizar la sesión: pausa reanudable (`paused`) si quedan filas sin importar, `completed` si todo se importó. */
export interface FinalizeResult { status: ImportSessionStatus; counts: Partial<Record<ImportItemStatus, number>>; pending_rows: number; }

export interface Pagination { length: number; size: number; page: number; lastPage: number; startIndex: number; endIndex: number; }
export interface Paginated<T> { records: T[]; pagination: Pagination; }

export interface ImportItemFilters { status?: ImportItemStatus | null; issue?: string | null; search?: string | null; group_key?: string | null; page: number; size: number; }

/** Celda enviada al servidor: texto o, en los libros de SIGAD, las líneas de un comprobante. */
export type ParsedCell = string | null | Record<string, string | null>[];
export interface ParsedSigadRow { row_number: number; columns: Record<string, ParsedCell>; }
export interface ParsedSigadFile {
  signature: string; headers: Record<string, string>; rows: ParsedSigadRow[]; errors: string[]; inactive: number;
  /** Solo los archivos por cuenta: la cuenta mayor de la celda «Cuenta Mayor:» y si el archivo trae columna Rut. */
  account_code?: string; has_rut_column?: boolean;
  /** Solo los libros de SIGAD: meses (AAAA-MM) presentes en el archivo y el elegido por Soporte. */
  periods?: string[]; period?: string;
  /** Solo el libro de ventas: documentos por mes de su fecha (para proponer el periodo). */
  periodCounts?: Record<string, number>;
  /** Solo con archivo complementario (libro de compras oficial): resumen de lo que aportó, para mostrarlo al cargar. */
  companionNote?: string;
}

export interface AnnexMunicipality { id: number; code: string; name: string; }

/** Cuenta mayor del plan que puede ser la maestra Cliente Nacional. */
export interface MasterAccountOption { account_id: number; type: 'cuenta' | 'subcuenta'; code: string; name: string; }
export interface MasterAccountOptions { accounts: MasterAccountOption[]; members_on_current_master: number; }

/** Respaldo versionado en S3 de una sesión: el original y una fotografía por finalización, cierre o purga. */
export interface ImportBackup {
  id: number; kind: 'original' | 'snapshot';
  reason: 'opened' | 'finalized' | 'completed' | 'aborted' | 'auto_paused' | 'purge' | 'closed_manual';
  rows_count: number; imported_count: number; created_at: string; created_by: string | null;
  format: 'json' | 'ndjson';
  /** Reemplazado por un snapshot más nuevo, o ya eliminado de S3: no se puede ver ni descargar. */
  superseded: boolean; deleted: boolean;
}

export interface ImportHistoryRow {
  row_number: number;
  original: Record<string, unknown> | null; normalized: Record<string, unknown> | null; result: Record<string, unknown> | null;
}
export interface ImportHistoryPage extends Paginated<ImportHistoryRow> { backup_id: number | null; }
