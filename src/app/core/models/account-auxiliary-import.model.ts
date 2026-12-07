import { ImportInfo, ImportIssue, ImportItemStatus, ImportWarning } from './consignee-import.model';

export type CodeSpace = 'PROVEEDOR' | 'CONSIGNATARIO' | 'EMPLEADO' | 'EMISOR' | 'GENERAL';
export type AccountAction = 'continue' | 'match_by_name' | 'change_account' | 'cancel';
export type AccountScenario =
  | 'ok' | 'enable_account' | 'blocked_role' | 'master_rut_file_concept' | 'master_concept_file_rut' | 'master_none' | 'account_kind_differs';
export type AuxiliaryKindCode = 'RUT' | 'CONCEPT' | 'NONE';

export interface CodeSpaceCandidate { type: CodeSpace; matched: number; agreeing: number; }

/** Verificación de la cuenta del archivo (paso intermedio): configuración de la cuenta frente al archivo y espacio de códigos. */
export interface AccountReview {
  account: { account_id: number; node_type: 'cuenta' | 'subcuenta'; code: string; display_code: string; name: string };
  master: { code: string; name: string; required_kind: AuxiliaryKindCode | null } | null;
  role: { code: string; name: string } | null;
  account_kind: AuxiliaryKindCode;
  file_kind: AuxiliaryKindCode;
  effective_kind: AuxiliaryKindCode;
  associations: number;
  code_space: { proposed: CodeSpace; selected: CodeSpace | null; total: number; candidates: CodeSpaceCandidate[] };
  decision: { confirmed: boolean; name_match: boolean };
  scenario: AccountScenario;
  blocked: boolean;
  message: string;
  actions: AccountAction[];
}

export interface AccountAuxiliaryCandidate { id: number; rut: string; name: string; }
export interface AccountAuxiliaryIssue extends ImportIssue { candidates?: AccountAuxiliaryCandidate[]; }

export type DocumentTypeCode = '03' | '04';
export type PersonType = 'natural' | 'juridica';

/** Ficha existente que resuelve la fila (el archivo puede no traer RUT y la ficha sí). El servidor la entrega para mostrarla. */
export interface MatchedAuxiliary {
  id: number; by: 'code' | 'document' | 'name' | null; name: string;
  document_type: DocumentTypeCode | null; rut: string | null;
}

export interface NormalizedAccountAuxiliary {
  code: string | null; name: string | null; rut: string | null;
  document_type: DocumentTypeCode | null; person_type: PersonType | null;
  /** Solo lectura: lo calcula el servidor al validar la fila; no se envía al guardar. */
  matched?: MatchedAuxiliary | null;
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
