import { ImportResolution } from './import-alternate.model';
import { ImportInfo, ImportIssue, ImportItemStatus, ImportWarning } from './consignee-import.model';

export type AccountAction = 'continue' | 'match_by_name' | 'change_account' | 'cancel';
export type AccountScenario =
  | 'ok' | 'enable_account' | 'blocked_role' | 'master_rut_file_concept' | 'master_concept_file_rut' | 'master_none' | 'account_kind_differs';
export type AuxiliaryKindCode = 'RUT' | 'CONCEPT' | 'NONE';
export type ForcedKind = 'RUT' | 'CONCEPT';
export type ForceBlockReason = 'has_associations' | 'master_requires' | 'own_import_role';

/** Verificación de la cuenta del archivo (paso intermedio): configuración de la cuenta frente al archivo y tipo con que trabajará. */
export interface AccountReview {
  account: { account_id: number; node_type: 'cuenta' | 'subcuenta'; code: string; display_code: string; name: string };
  master: { code: string; name: string; required_kind: AuxiliaryKindCode | null } | null;
  role: { code: string; name: string } | null;
  account_kind: AuxiliaryKindCode;
  file_kind: AuxiliaryKindCode;
  effective_kind: AuxiliaryKindCode;
  associations: number;
  detected: { has_rut_column: boolean; rows_with_rut: number; rows_total: number };
  can_force: boolean;
  force_block_reason: ForceBlockReason | null;
  forced_kind: ForcedKind | null;
  decision: { confirmed: boolean; name_match: boolean };
  scenario: AccountScenario;
  blocked: boolean;
  message: string;
  actions: AccountAction[];
}

export interface AccountAuxiliaryCandidate { id: number; rut: string; name: string; kind: 'RUT' | 'CONCEPT'; fits_account: boolean; }
export interface AccountAuxiliaryIssue extends ImportIssue { candidates?: AccountAuxiliaryCandidate[]; }

export type DocumentTypeCode = '03' | '04';
export type PersonType = 'natural' | 'juridica';

/** Ficha existente que resuelve la fila (el archivo puede no traer RUT y la ficha sí). El servidor la entrega para mostrarla. */
export interface MatchedAuxiliary {
  id: number; by: 'code' | 'document' | 'name' | null; name: string;
  document_type: DocumentTypeCode | null; rut: string | null;
}

/** Decisión de Soporte sobre una fila: crear una ficha nueva aunque exista otra con el mismo nombre, o «misma ficha» (código alternativo). */
/** `for` es la huella de la fila que el servidor guarda al resolver: se reenvía tal cual en los guardados siguientes. */
export type RowResolution = ImportResolution;

export interface NormalizedAccountAuxiliary {
  code: string | null; name: string | null; rut: string | null;
  document_type: DocumentTypeCode | null; person_type: PersonType | null;
  /** Solo lectura: lo calcula el servidor al validar la fila; no se envía al guardar. */
  matched?: MatchedAuxiliary | null;
  /** Solo se envía al guardar: el servidor la sella y la invalida si la fila cambia. */
  resolution?: RowResolution | null;
}

export type AccountAuxiliarySkipReason = 'already_associated' | 'standard_manual' | 'manual';

/** Advertencia verificable de esta importación: `suggested` resume lo que se creará (documento, nombre y tipo de persona). */
export type AccountAuxiliaryWarning = ImportWarning;

export interface AccountAuxiliaryItem {
  id: number; row_number: number; status: ImportItemStatus;
  original: Record<string, string | null>; normalized: NormalizedAccountAuxiliary;
  errors: AccountAuxiliaryIssue[]; warnings: AccountAuxiliaryWarning[]; infos: ImportInfo[]; branch?: null;
  skip_reason: AccountAuxiliarySkipReason | null;
  result: { third_company_id: number; auxiliary: 'created' | 'linked'; document_type: DocumentTypeCode | null } | null;
  failure_message: string | null; updated_by: number | null;
}

export interface AccountAuxiliaryRequirements {
  ready: boolean;
  modules: { aduana: boolean; contabilidad: boolean; account_plan: boolean };
  blockers: { code: string; message: string }[];
}
