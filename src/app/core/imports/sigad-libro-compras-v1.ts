import { ParsedSigadRow } from '../models/consignee-import.model';
import { normalizeHeader } from './sigad-clientes-v1';
import { BookLine, TRANSFER_BOOK_ISSUE_LABELS } from './sigad-libro-v1';

/** Libro de Compras de SIGAD (archivo LC mensual, hoja Compras). Espejo de qdoora-api/app/Support/Imports/PurchaseBookV1.php. */
export const SIGAD_LIBRO_COMPRAS_V1 = {
  code: 'SIGAD_LIBRO_COMPRAS_V1',
  sheetNames: ['Compras'],
  documentTypes: ['TCFCE', 'TCFEE', 'TCCCE'],
  headers: {
    date: 'FECHA', type: 'TIPO', document_number: 'NRO DOCTO.', number: 'NUMERO', account_code: 'COD. CUENTA', account_name: 'CUENTA',
    rut: 'RUT', name: 'NOMBRE PROVEEDOR', cost_center: 'CENTRO COSTO', dispatch: 'DESPACHO', analysis_code: 'CODIGOANALISIS',
    line_gloss: 'GLOSA DETALLE', exempt_value: 'VALOR EXENTO', affected_value: 'VALOR AFECT 100%', proportional_value: 'VALOR AFECTO PROPORCIONAL',
    affected_exempt_value: 'VALOR AFECT EXENTO', debit: 'DEBE', credit: 'HABER',
  } as Record<string, string>,
  required: ['date', 'type', 'document_number', 'number', 'account_code', 'rut', 'name', 'debit', 'credit'],
  labels: {
    date: 'Fecha', type: 'Tipo', document_number: 'Nro Docto.', number: 'Número', account_code: 'Cód. Cuenta', account_name: 'Cuenta', rut: 'Rut',
    name: 'Nombre Proveedor', cost_center: 'Centro Costo', dispatch: 'Despacho', analysis_code: 'CodigoAnalisis', line_gloss: 'Glosa Detalle',
    exempt_value: 'Valor Exento', affected_value: 'Valor Afect 100%', proportional_value: 'Valor Afecto Proporcional',
    affected_exempt_value: 'Valor Afect Exento', debit: 'Debe', credit: 'Haber',
  } as Record<string, string>,
};

/** Tipo del libro de compras oficial de SIGAD => tipo del LC. */
export const OFFICIAL_PURCHASE_TYPES: Record<string, string> = { 'F.ELECT.': 'TCFCE', 'FEX.ELECT.': 'TCFEE', 'NC.ELECT.': 'TCCCE' };

/** Texto corto de cada código de validación del libro de compras (chips y filtro «Problema»). */
export const PURCHASE_BOOK_ISSUE_LABELS: Record<string, string> = {
  ...TRANSFER_BOOK_ISSUE_LABELS,
  TYPE_NOT_SUPPORTED: 'No es documento de compra',
  DOCUMENT_TYPE_UNAVAILABLE: 'Tipo de documento inactivo',
  DOCUMENT_NUMBER_MISSING: 'Sin folio',
  MIXED_HEADER: 'Documento inconsistente',
  PROVIDER_LINE_INVALID: 'Línea de proveedor inválida',
  VAT_LINE_INVALID: 'Línea de IVA inválida',
  PROVIDER_NOT_FOUND: 'Proveedor inexistente',
  PROVIDER_BY_RUT: 'Proveedor por RUT: confirmar',
  PURCHASE_EXISTS: 'Compra pendiente del RCV',
  TOTALS_MISMATCH: 'Totales incoherentes',
  OTHER_TAX_IN_EXPENSE: 'Otros impuestos: confirmar',
  VAT_MISMATCH: 'IVA distinto del 19 %',
  AFFECTED_EXEMPT: 'Afecto exento: confirmar',
  EMISSION_AFTER_RECEPTION: 'Emisión posterior',
  EMISSION_OTHER_MONTH: 'Emisión de otro mes: confirmar',
  EMISSION_ASSUMED: 'Emisión supuesta: confirmar',
};

export const cleanRut = (value: unknown): string => String(value ?? '').replace(/[^0-9kK]/g, '').toUpperCase();

/** Una fila de importación por documento: las líneas con el mismo tipo y Número SIGAD, en el orden del archivo. */
export function groupPurchaseDocuments(lines: { excelRow: number; line: BookLine }[]): ParsedSigadRow[] {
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

/** Clave de un documento del LC para cruzarlo con el libro oficial: tipo, folio SII y RUT del proveedor. */
export function documentKey(row: ParsedSigadRow): string {
  const lines = row.columns['lines'] as BookLine[];
  const folio = lines.map((l) => l['document_number']).find((f) => f !== null && f !== undefined && !/^0+$/.test(f)) ?? '';

  return `${row.columns['type']}|${folio}|${cleanRut(lines[0]?.['rut'])}`;
}

/**
 * Lee el libro de compras oficial de SIGAD (matriz de la primera hoja): ubica la fila de encabezados y devuelve
 * tipo|folio|rut => fecha de emisión (AAAA-MM-DD). Ignora totales, títulos y tipos que no se importan.
 */
export function readOfficialPurchaseBook(matrix: unknown[][], toDate: (v: unknown) => string | null): Map<string, string> {
  const book = new Map<string, string>();
  let pos: { date: number; folio: number; type: number; rut: number } | null = null;
  for (const row of matrix) {
    const heads = (row ?? []).map((h) => normalizeHeader(h));
    if (heads.includes('FECHA') && heads.includes('R.U.T')) {
      pos = { date: heads.indexOf('FECHA'), folio: heads.findIndex((h) => h.startsWith('N') && h.includes('DOCTO')), type: heads.indexOf('TIPO'), rut: heads.indexOf('R.U.T') };
      continue;
    }
    if (!pos) continue;
    const type = OFFICIAL_PURCHASE_TYPES[String(row[pos.type] ?? '').trim()];
    const date = toDate(row[pos.date]);
    const folio = row[pos.folio];
    if (!type || !date || folio === null || folio === undefined || folio === '') continue;
    book.set(`${type}|${Math.trunc(Number(folio))}|${cleanRut(row[pos.rut])}`, date);
  }

  return book;
}

/** Agrega a cada documento la emisión propuesta (del libro o supuesta) y cuenta cuántos encontró. No envía nada más del libro. */
export function withEmissionDates(rows: ParsedSigadRow[], book: Map<string, string> | null): { rows: ParsedSigadRow[]; found: number } {
  let found = 0;
  const enriched = rows.map((row) => {
    const date = book?.get(documentKey(row)) ?? null;
    if (date) found++;

    return { ...row, columns: { ...row.columns, emission_date: date, emission_source: date ? 'book' : 'assumed' } };
  });

  return { rows: enriched, found };
}

/** Documentos repetidos (mismo tipo, folio y proveedor en dos Números SIGAD). */
export function duplicatedDocuments(rows: ParsedSigadRow[]): number {
  const seen = new Set<string>();
  let duplicated = 0;
  for (const row of rows) {
    const key = documentKey(row);
    if (seen.has(key)) duplicated++;
    seen.add(key);
  }

  return duplicated;
}
