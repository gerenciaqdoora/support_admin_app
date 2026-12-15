import { SIGAD_LIBRO_V1, SigadBookFormat, TRANSFER_BOOK_ISSUE_LABELS } from './sigad-libro-v1';

/** Libro de Ingresos de SIGAD (TCI): las 17 columnas del de traspasos, hoja «Ingresos». Espejo de qdoora-api/app/Support/Imports/IncomeBookV1.php. */
export const SIGAD_LIBRO_INGRESOS_V1: SigadBookFormat = {
  ...SIGAD_LIBRO_V1,
  code: 'SIGAD_LIBRO_INGRESOS_V1',
  sheetName: 'Ingresos',
  supportedTypes: ['TCI'],
  title: 'Libro de Ingresos',
  typeLabel: 'de ingreso',
  typeHelp: 'TCI (ingreso de caja o banco). Otros tipos se rechazan.',
  omit: ['counterpart', 'analysis_name'],
};

/** Texto corto de cada código de validación del paso 12 (chips y filtro «Problema»). */
export const INCOME_BOOK_ISSUE_LABELS: Record<string, string> = {
  ...TRANSFER_BOOK_ISSUE_LABELS,
  TYPE_NOT_SUPPORTED: 'No es ingreso',
  NO_TREASURY_ACCOUNT: 'Sin caja o banco',
  BANK_CREDIT: 'Banco al Haber: egreso',
  PAYMENT_DOCUMENT_INVALID: 'Medio de pago inválido',
  PAYMENT_DOCUMENT_MISSING: 'Falta documento de sistema',
  TREASURY_DUPLICATE: 'Posible duplicado en Tesorería',
};
