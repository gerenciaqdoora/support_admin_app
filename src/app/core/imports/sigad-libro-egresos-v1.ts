import { SIGAD_LIBRO_V1, SigadBookFormat } from './sigad-libro-v1';
import { INCOME_BOOK_ISSUE_LABELS } from './sigad-libro-ingresos-v1';

/** Libro de Egresos de SIGAD (TCE): las 17 columnas del de traspasos, hoja «Egresos». Espejo de qdoora-api/app/Support/Imports/EgressBookV1.php. */
export const SIGAD_LIBRO_EGRESOS_V1: SigadBookFormat = {
  ...SIGAD_LIBRO_V1,
  code: 'SIGAD_LIBRO_EGRESOS_V1',
  sheetName: 'Egresos',
  supportedTypes: ['TCE'],
  title: 'Libro de Egresos',
  typeLabel: 'de egreso',
  typeHelp: 'TCE (egreso de caja o banco). Otros tipos se rechazan.',
  omit: ['counterpart', 'analysis_name'],
};

/** Texto corto de cada código de validación del paso 13 (chips y filtro «Problema»). */
export const EGRESS_BOOK_ISSUE_LABELS: Record<string, string> = {
  ...INCOME_BOOK_ISSUE_LABELS,
  TYPE_NOT_SUPPORTED: 'No es egreso',
  BANK_DEBIT: 'Banco al Debe: ingreso',
};
