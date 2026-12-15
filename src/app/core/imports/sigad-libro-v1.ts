import { ParsedSigadRow } from '../models/consignee-import.model';

/** Libro de SIGAD (TCT; TCI y TCE comparten columnas). Espejo de qdoora-api/app/Support/Imports/TransferBookV1.php. */
export const SIGAD_LIBRO_V1 = {
  code: 'SIGAD_LIBRO_V1',
  sheetName: 'Traspasos',
  supportedTypes: ['TCT'] as string[],
  /** Texto del lector y de la plantilla. */
  title: 'Libro de Traspasos',
  typeLabel: 'de traspaso',
  typeHelp: 'TCT (traspaso). Otros tipos se rechazan.',
  /** Columnas que se validan en el encabezado pero no se envían ni como clave (minimización; el servidor las rechaza). */
  omit: [] as string[],
  /** Encabezado esperado (ya normalizado) de cada columna. */
  headers: {
    date: 'FECHA', type: 'TIPO', number: 'NUMERO', account_code: 'COD. CUENTA', account_name: 'CUENTA', rut: 'RUT', name: 'NOMBRE',
    analysis_code: 'CODANALISIS', analysis_name: 'NOMBRE CODIGO ANALISIS', counterpart: 'RECIBIDO DE / GIRADO A',
    header_gloss: 'GLOSA DEL COMPROBANTE', cost_center: 'CENTRO COSTO', dispatch: 'DESPACHO', document_number: 'NRO DOCTO.',
    line_gloss: 'GLOSA DETALLE', debit: 'DEBE', credit: 'HABER',
  } as Record<string, string>,
  required: ['date', 'type', 'number', 'account_code', 'header_gloss', 'debit', 'credit'],
  labels: {
    date: 'Fecha', type: 'Tipo', number: 'Número', account_code: 'Cód. Cuenta', account_name: 'Cuenta', rut: 'Rut', name: 'Nombre',
    analysis_code: 'CodAnálisis', analysis_name: 'Nombre Código Análisis', counterpart: 'Recibido De / Girado A',
    header_gloss: 'Glosa del comprobante', cost_center: 'Centro Costo', dispatch: 'Despacho', document_number: 'Nro Docto.',
    line_gloss: 'Glosa Detalle', debit: 'Debe', credit: 'Haber',
  } as Record<string, string>,
};

/** Formato de un libro de SIGAD de 17 columnas (traspasos, ingresos). */
export type SigadBookFormat = typeof SIGAD_LIBRO_V1;

export type BookLine = Record<string, string | null>;

/** Texto corto de cada código de validación (chips y filtro «Problema»). */
export const TRANSFER_BOOK_ISSUE_LABELS: Record<string, string> = {
  TYPE_NOT_SUPPORTED: 'No es traspaso',
  DATE_OUTSIDE_PERIOD: 'Fecha fuera del mes',
  MIXED_HEADER: 'Cabecera inconsistente',
  UNBALANCED: 'Descuadrado',
  INVALID_AMOUNT: 'Monto inválido',
  ACCOUNT_NOT_FOUND: 'Cuenta inexistente',
  ACCOUNT_NOT_LEAF: 'Cuenta con subcuentas',
  DISPATCH_REQUIRED: 'Falta despacho',
  AUXILIARY_REQUIRED: 'Falta auxiliar',
  AUXILIARY_AMBIGUOUS: 'Varios auxiliares posibles',
  AUXILIARY_NOT_ASSOCIATED: 'Auxiliar sin asociar',
  AUXILIARY_KIND_MISMATCH: 'Auxiliar de otro tipo',
  AUXILIARY_BY_RUT: 'Auxiliar por RUT: confirmar',
  AUXILIARY_BY_NAME: 'Auxiliar por nombre: confirmar',
  ACCOUNT_WITHOUT_AUXILIARY: 'Cuenta sin auxiliar',
  COST_CENTER_IGNORED: 'Centro de costo no se usa',
  COST_CENTER_NOT_APPLICABLE: 'Centro de costo no aplica',
  COST_CENTER_NOT_FOUND: 'Centro de costo inexistente',
  COST_CENTER_REQUIRED: 'Falta centro de costo',
};

/** Una fila de importación por comprobante: las líneas con el mismo número, en el orden del archivo. */
export function groupVouchers(lines: { excelRow: number; line: BookLine }[]): ParsedSigadRow[] {
  const byNumber = new Map<string, ParsedSigadRow>();
  for (const { excelRow, line } of lines) {
    const number = line['number'] ?? '';
    const row = byNumber.get(number) ?? { row_number: excelRow, columns: { number, lines: [] } };
    (row.columns['lines'] as BookLine[]).push(line);
    byNumber.set(number, row);
  }

  return [...byNumber.values()];
}

/** Meses (AAAA-MM) presentes en el archivo, ordenados y sin repetir. */
export function periodsOf(lines: BookLine[]): string[] {
  return [...new Set(lines.map((l) => (l['date'] ?? '').slice(0, 7)).filter((p) => /^\d{4}-\d{2}$/.test(p)))].sort();
}

/** Documentos por mes (AAAA-MM) según la fecha de su primera línea. */
export function periodCountsOf(rows: ParsedSigadRow[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const row of rows) {
    const month = (((row.columns['lines'] as BookLine[])[0]?.['date']) ?? '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(month)) counts[month] = (counts[month] ?? 0) + 1;
  }

  return counts;
}

/** El mes con más documentos (en empate, el más antiguo). Vacío si no hay fechas. */
export function proposedPeriod(counts: Record<string, number>): string {
  return Object.keys(counts).sort().reduce((best, month) => (best === '' || counts[month] > counts[best] ? month : best), '');
}
