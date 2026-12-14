import type { ImportReimport } from '../imports/reimport';

export type ImportStepStatus = 'pending' | 'in_progress' | 'completed' | 'not_applicable';

export interface ImportStepSummary {
  imported: number;
  /** Fallidas en la última ejecución de la última sesión. */
  failed: number;
  last_at: string | null;
  /** Filas de la sesión que aún no se importaron: lo que queda por retomar tras finalizar. */
  pending_rows: number;
  /** Sesión pausada sin actividad por más de 180 días: requiere una decisión de Soporte. */
  review_due: boolean;
}

export interface ImportStepAccount {
  account_id: number; node_type: 'cuenta' | 'subcuenta'; code: string; name: string;
  imported: number; status: string; last_at: string | null;
  /** Sesión de la cuenta (una por cuenta) y sus filas por retomar. */
  session_id: number; pending_rows: number;
  /** Archivo de la última sesión de la cuenta. */
  file_name?: string | null;
}

/** no se realizó (se hará después) | no se va a realizar. */
export type NotApplicableReasonType = 'not_done' | 'not_planned';

/** Declaración de Soporte de que un paso no aplica: quién, cuándo y por qué. Las marcas anteriores no tienen motivo. */
export interface ImportStepNotApplicable {
  reason_type: NotApplicableReasonType | null;
  reason: string | null;
  marked_by_name: string | null;
  marked_at: string | null;
}

export interface ImportStep {
  code: string;
  order: number;
  title: string;
  description: string;
  status: ImportStepStatus;
  /** Solo con estado «No aplica». */
  not_applicable: ImportStepNotApplicable | null;
  depends_on: string[];
  blocked: boolean;
  blocked_reason: string | null;
  summary: ImportStepSummary | null;
  /** Un paso repetible se importa archivo por archivo (auxiliares por cuenta) y se cierra a mano. */
  repeatable: boolean;
  /** Solo los pasos repetibles: cuentas con sesiones de importación. */
  accounts: ImportStepAccount[];
  /** Paso por reimportar: la maestra cambió de tipo de auxiliar desde que se completó. */
  reimport?: ImportReimport | null;
}

export interface ImportWizardProgress {
  /** Pasos Completados o marcados como No aplica. */
  completed: number;
  total: number;
}

export interface ImportWizardOverview {
  steps: ImportStep[];
  progress: ImportWizardProgress;
}
