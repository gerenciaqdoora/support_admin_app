import { ParsedSigadRow } from '../models/consignee-import.model';
import { BookLine, TRANSFER_BOOK_ISSUE_LABELS } from './sigad-libro-v1';

/** Libro de Honorarios de SIGAD (archivo LH mensual, hoja Honorarios). Espejo de qdoora-api/app/Support/Imports/HonorariumBookV1.php. */
export const SIGAD_LIBRO_HONORARIOS_V1 = {
  code: 'SIGAD_LIBRO_HONORARIOS_V1',
  sheetNames: ['Honorarios'],
  /** TCBHT se lee y el servidor lo omite hasta verificar su tratamiento. */
  documentTypes: ['TCBHE', 'TCBHT'],
  headers: {
    date: 'FECHA', type: 'TIPO', number: 'NUMERO', account_code: 'COD. CUENTA', account_name: 'CUENTA', rut: 'RUT', name: 'NOMBRE', code: 'CODIGO',
    gloss: 'GLOSA DEL COMPROBANTE', cost_center: 'CENTRO COSTO', dispatch: 'DESPACHO', document_number: 'NRO DOCTO.', debit: 'DEBE', credit: 'HABER',
  } as Record<string, string>,
  required: ['date', 'type', 'number', 'account_code', 'rut', 'name', 'debit', 'credit'],
  labels: {
    date: 'Fecha', type: 'Tipo', number: 'Número', account_code: 'Cód. Cuenta', account_name: 'Cuenta', rut: 'Rut', name: 'Nombre', code: 'Codigo',
    gloss: 'Glosa del comprobante', cost_center: 'Centro Costo', dispatch: 'Despacho', document_number: 'Nro Docto.', debit: 'Debe', credit: 'Haber',
  } as Record<string, string>,
};

/** Texto corto de cada código de validación del libro de honorarios (chips y filtro «Problema»). */
export const HONORARIUM_BOOK_ISSUE_LABELS: Record<string, string> = {
  ...TRANSFER_BOOK_ISSUE_LABELS,
  TYPE_NOT_SUPPORTED: 'No es boleta de honorarios',
  DOCUMENT_TYPE_UNAVAILABLE: 'Tipo de documento inactivo',
  DOCUMENT_NUMBER_MISSING: 'Sin folio',
  MIXED_HEADER: 'Documento inconsistente',
  ISSUER_LINE_INVALID: 'Línea de prestador inválida',
  RETENTION_LINE_INVALID: 'Línea de retención inválida',
  ISSUER_NOT_FOUND: 'Prestador inexistente',
  ISSUER_BY_RUT: 'Prestador por RUT: confirmar',
  ISSUER_CODE_MISMATCH: 'Código SIGAD distinto: confirmar',
  SLIP_EXISTS: 'Boleta pendiente en el sistema',
  TOTALS_MISMATCH: 'Totales incoherentes',
  NO_RETENTION: 'Sin retención: confirmar',
  RETENTION_RATE_ATYPICAL: 'Tasa de retención distinta: confirmar',
  EMISSION_AFTER_ACCOUNTING: 'Emisión posterior',
};

export const cleanRut = (value: unknown): string => String(value ?? '').replace(/[^0-9kK]/g, '').toUpperCase();

/** Una fila de importación por documento: las líneas con el mismo tipo y Número SIGAD, en el orden del archivo. */
export function groupHonorariumDocuments(lines: { excelRow: number; line: BookLine }[]): ParsedSigadRow[] {
  const byKey = new Map<string, ParsedSigadRow>();
  for (const { excelRow, line } of lines) {
    const type = line['type'] ?? '';
    const number = line['number'] ?? '';
    const key = `${type}|${number}`;
    const row = byKey.get(key) ?? { row_number: excelRow, columns: { type, number, lines: [] } };
    (row.columns['lines'] as BookLine[]).push(line);
    byKey.set(key, row);
  }

  return [...byKey.values()];
}

/** Clave de un documento del LH: tipo, folio de la boleta y RUT del prestador. */
export function honorariumDocumentKey(row: ParsedSigadRow): string {
  const lines = row.columns['lines'] as BookLine[];
  const folio = lines.map((l) => l['document_number']).find((f) => f !== null && f !== undefined && !/^0+$/.test(f)) ?? '';

  return `${row.columns['type']}|${folio}|${cleanRut(lines[0]?.['rut'])}`;
}

/** Documentos repetidos (mismo tipo, folio y prestador en dos Números SIGAD). */
export function duplicatedHonorariumDocuments(rows: ParsedSigadRow[]): number {
  const seen = new Set<string>();
  let duplicated = 0;
  for (const row of rows) {
    const key = honorariumDocumentKey(row);
    if (seen.has(key)) duplicated++;
    seen.add(key);
  }

  return duplicated;
}
