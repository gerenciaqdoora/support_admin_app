import { ParsedSigadRow } from '../models/consignee-import.model';
import { BookLine, TRANSFER_BOOK_ISSUE_LABELS } from './sigad-libro-v1';

/** Libro de Ventas de SIGAD (hojas DTE y NotaCobro). Espejo de qdoora-api/app/Support/Imports/SaleBookV1.php. */
export const SIGAD_LIBRO_VENTAS_V1 = {
  code: 'SIGAD_LIBRO_VENTAS_V1',
  sheetNames: ['DTE', 'NotaCobro'],
  documentTypes: ['DE33', 'DE34', 'DE56', 'DE61'],
  /** Notas de cobro internas: se envían y el servidor las deja omitidas hasta verificar su tratamiento. */
  pendingTypes: ['TCNC', 'TCND'],
  headers: {
    date: 'FECHA', type: 'TIPO', number: 'NUMERO', account_code: 'COD. CUENTA', account_name: 'CUENTA', rut: 'RUT CLIENTE',
    name: 'NOMBRE CLIENTES', analysis_code: 'CODIGOANALISIS', analysis_name: 'NOMBRE CODIGO ANALISIS', cost_center: 'CENTRO COSTO',
    dispatch: 'DESPACHO', document_number: 'NRO DOCTO.', debit: 'DEBE', credit: 'HABER',
  } as Record<string, string>,
  required: ['date', 'type', 'number', 'account_code', 'rut', 'name', 'debit', 'credit'],
  labels: {
    date: 'Fecha', type: 'Tipo', number: 'Número', account_code: 'Cód. Cuenta', account_name: 'Cuenta', rut: 'Rut Cliente',
    name: 'Nombre Clientes', analysis_code: 'CodigoAnalisis', analysis_name: 'Nombre Código Análisis', cost_center: 'Centro Costo',
    dispatch: 'Despacho', document_number: 'Nro Docto.', debit: 'Debe', credit: 'Haber',
  } as Record<string, string>,
};

/** Texto corto de cada código de validación del libro de ventas (chips y filtro «Problema»). */
export const SALE_BOOK_ISSUE_LABELS: Record<string, string> = {
  ...TRANSFER_BOOK_ISSUE_LABELS,
  TYPE_NOT_SUPPORTED: 'No es documento de venta',
  DOCUMENT_TYPE_UNAVAILABLE: 'Tipo de documento inactivo',
  DATE_INVALID: 'Fecha inválida',
  MIXED_HEADER: 'Documento inconsistente',
  CLIENT_LINE_INVALID: 'Línea de cliente inválida',
  CLIENT_NOT_FOUND: 'Cliente inexistente',
  CLIENT_BY_RUT: 'Cliente por RUT: confirmar',
  SALE_EXISTS: 'Venta pendiente del RCV',
};

/** Una fila de importación por documento: las líneas con el mismo tipo y folio, en el orden del archivo. */
export function groupSaleDocuments(lines: { excelRow: number; line: BookLine }[]): ParsedSigadRow[] {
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
