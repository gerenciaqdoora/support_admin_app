import { ImportItemStatus } from './consignee-import.model';
import { RememberablePair } from './import-alternate.model';

/** Cómo se halló el auxiliar de una línea: por código de la cuenta, RUT, nombre, elegido por Soporte o la contraparte del documento (cliente de una venta, proveedor de una compra). */
export type AuxiliarySource = 'code' | 'rut' | 'name' | 'chosen' | 'client' | 'provider' | null;
export type AccountKindCode = 'NONE' | 'RUT' | 'CONCEPT';

export interface TransferBookLine {
  index: number; account_code: string; account_display: string; account_name: string | null; account_kind: AccountKindCode | null;
  rut: string | null; name: string | null; analysis_code: string | null; analysis_name: string | null;
  auxiliary_id: number | null; auxiliary_name: string | null; auxiliary_source: AuxiliarySource;
  cost_center: string | null; cost_center_id: number | null; cost_center_name: string | null;
  dispatch: string | null; document_number: string | null; gloss: string | null; debit: number; credit: number;
  /** Cómo está configurada la cuenta hoy (lo calcula el servidor al validar; explica cada casilla del asiento). */
  dispatch_required?: boolean; account_result?: boolean;
  /** Decisiones de Soporte (se envían en `updateItem`; el servidor no acepta nada más de la línea). */
  chosen_auxiliary_id?: number | null; without_auxiliary?: boolean; chosen_cost_center_id?: number | null; ignore_cost_center?: boolean;
}

export interface NormalizedTransferVoucher {
  number: string; date: string | null; type: string; gloss: string | null; header_mismatch: boolean;
  lines: TransferBookLine[]; totals?: { debit: number; credit: number };
}

/** Decisión por línea que `updateItem` acepta. */
export interface TransferBookLineChoice {
  index: number; chosen_auxiliary_id?: number; without_auxiliary?: boolean; chosen_cost_center_id?: number; ignore_cost_center?: boolean;
  /** Solo libro de ingresos: medio de pago elegido para una línea de caja o banco. */
  chosen_payment_document_id?: number; chosen_payment_document_number?: string;
}

/** Lo único que el servidor acepta al editar un comprobante: decisiones por línea (todo lo demás sale del archivo). */
export interface TransferBookItemEdit { lines: TransferBookLineChoice[]; }

export interface TransferBookIssue {
  code: string; message: string; lines: number[]; level?: 'warning' | 'info'; verified?: boolean;
  account_code?: string; auxiliary_id?: number | null; known?: boolean; suggested_kind?: 'RUT' | 'CONCEPT' | null; candidates?: number[];
  /** El código de análisis de la línea no es conocido por la cuenta: Soporte puede recordarlo para la ficha elegida. */
  rememberable?: RememberablePair;
}

export interface TransferBookItem {
  id: number; row_number: number; status: ImportItemStatus; normalized: NormalizedTransferVoucher;
  errors: TransferBookIssue[]; warnings: TransferBookIssue[]; infos: TransferBookIssue[];
  skip_reason: string | null; result: { voucher_id: string; voucher_year: number; folio: string | null } | null; failure_message: string | null;
}

export interface TransferBookAccountSummary {
  code: string; display: string; name: string | null; exists: boolean; kind: AccountKindCode | null;
  lines: number; lines_with_rut: number; lines_with_code: number; issues: Record<string, number>; movements_without_auxiliary: number;
  /** Auxiliar sugerido para las líneas sin auxiliar: el asociado a la cuenta con código SIGAD 1 (p. ej. Tesorería). */
  suggested_auxiliary_id?: number | null; suggested_auxiliary_name?: string | null;
}

export interface AuxiliaryOption { id: number; name: string; kind: 'RUT' | 'CONCEPT'; associated: boolean; }
export interface CostCenterOption { id: number; name: string; }

/** Un par (cuenta, código de análisis) del libro: por resolver (con sugerencia) o recordado en esta sesión. */
export interface SigadCodeRow {
  account_code: string; display: string; kind: 'RUT' | 'CONCEPT' | null; analysis_code: string; analysis_name: string | null; lines: number | null;
  /** `associated`: la ficha ya está asociada a la cuenta; si no, recordar exige asociarla antes. */
  suggestion?: { auxiliary_id: number; name: string; source: 'rut' | 'name' | 'similar'; associated: boolean } | null;
  /** Solo los recordados: la ficha a la que pertenece el código. */
  auxiliary_id?: number; auxiliary_name?: string | null;
}

export interface RememberCodeResult { items_reevaluated: number; lines_resolved: number; }
