import { ImportItemStatus } from './consignee-import.model';

/** Resoluciones de fila: crear una ficha nueva (paso 7) o «misma ficha» (código alternativo de otra fila o de una ficha existente). */
export type ImportResolution =
  | { type: 'create_new'; for?: string }
  | { type: 'same_as'; target: 'row'; item_id: number; for?: string }
  | { type: 'same_as'; target: 'auxiliary'; auxiliary_id: number; for?: string };

/** Destino propuesto por el servidor en un error resoluble (RUT_DUPLICATED, AUX_HAS_OTHER_CODE…). */
export interface AlternateHint { item_id?: number; auxiliary_id?: number; }

export interface AlternateTargetInfo { kind: 'row' | 'auxiliary'; row_number: number | null; name: string; }

export interface AlternateRowOption { item_id: number; row_number: number; code: string | null; name: string | null; rut: string | null; status: ImportItemStatus; }
export interface AlternateAuxiliaryOption { id: number; name: string; rut: string | null; kind: 'RUT' | 'CONCEPT'; codes: string[]; similar: boolean; }
export interface AlternateCandidates { rows: AlternateRowOption[]; auxiliaries: AlternateAuxiliaryOption[]; }
export interface GroupDuplicatesResult { groups: number; grouped: number; skipped_groups: number; }

/** Par (cuenta, código de análisis) de un libro que Soporte puede recordar para una ficha. */
export interface RememberablePair { account_code: string; analysis_code: string; }
