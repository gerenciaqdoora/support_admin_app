import { ImportInfo, ImportIssue, ImportItemStatus, ImportWarning } from './consignee-import.model';

/** Importación de DIN de SIGAD (paso 14). Espejo de lo que entrega DinImportService::presentItem en qdoora-api. */
export type DinEngineStatus = 'ok' | 'rounding' | 'differs' | 'error';

export interface DinCatalogEntry {
  role: 'consignee' | 'consignor' | 'carrier' | 'issuer';
  label: string;
  name: string;
  action: 'link' | 'create' | 'same_as_carrier';
}

/** Resumen por rol de los catálogos que la sesión enlaza o crea (GET catalog-preview). */
export interface DinCatalogPreview {
  role: DinCatalogEntry['role'];
  label: string;
  link: number;
  create: number;
  same_as_carrier: number;
  /** Nombre (en mayúsculas) => acción. */
  names: Record<string, DinCatalogEntry['action']>;
}

/** Formato interno de la DIN (DinSigadNormalizer): solo los campos que muestra el portal. */
export interface NormalizedDin {
  source: { despacho: string; fecha_aceptacion: string | null; fecha_pago: string | null; aclaracion: boolean; anulada: boolean };
  header: {
    dispatch_number: string | null; check_digit: string | null; operation_type_code: string; total_items: number;
    fob_value: number; cif_value: number; customs_value: number;
  };
  identification: { consignee_name: string; consignee_rut: string | null; consignor_name: string | null };
  items: { item_number: number; tariff_code: string; description_sna: string; fob_value: number; cif_value: number; ad_valorem_amount: number }[];
  accounts: { account_code: string; amount_usd: number }[];
  catalog: DinCatalogEntry[];
}

export interface DinImportItem {
  id: number; row_number: number; status: ImportItemStatus;
  original: Record<string, unknown>; normalized: NormalizedDin;
  errors: ImportIssue[]; warnings: ImportWarning[]; infos: ImportInfo[];
  /** `annulled`: DIN anulada en SIGAD (omisión automática); `manual`: omitida por Soporte. */
  skip_reason: string | null;
  result: { dispatch_id: number; created: Record<string, number>; engine: { status: DinEngineStatus; diffs: string[] } } | null;
  failure_message: string | null; updated_by: number | null;
}
