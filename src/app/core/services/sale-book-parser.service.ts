import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { ImportFileParser } from '../imports/import-kind';
import { normalizeHeader } from '../imports/sigad-clientes-v1';
import { BookLine, periodCountsOf, periodsOf } from '../imports/sigad-libro-v1';
import { SIGAD_LIBRO_VENTAS_V1, groupSaleDocuments } from '../imports/sigad-libro-ventas-v1';
import { ParsedSigadFile } from '../models/consignee-import.model';

const MAX_BYTES = 10 * 1024 * 1024;

/** Lee en el navegador el Libro de Ventas de SIGAD (hojas DTE y NotaCobro) y lo agrupa por documento (tipo + folio). */
@Injectable({ providedIn: 'root' })
export class SaleBookParserService implements ImportFileParser {
  async parse(file: File): Promise<ParsedSigadFile> {
    if (!/\.(xls|xlsx)$/i.test(file.name)) return this.fail('El archivo debe ser .xls o .xlsx.');
    if (file.size > MAX_BYTES) return this.fail('El archivo supera los 10 MB.');

    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const names = SIGAD_LIBRO_VENTAS_V1.sheetNames.filter((n) => workbook.Sheets[n]);
    const sheets = (names.length ? names : workbook.SheetNames.slice(0, 1)).map((n) => workbook.Sheets[n]);
    if (sheets.length === 0) return this.fail('El archivo no contiene hojas.');

    // raw: true conserva el serial de la fecha; se formatea aquí.
    return this.fromSheets(sheets.map((s) => XLSX.utils.sheet_to_json<unknown[]>(s, { header: 1, raw: true, defval: null })));
  }

  /** Separado de parse() para probarlo sin archivos: una matriz por hoja, cada una con su fila de encabezados. */
  fromSheets(matrices: unknown[][][]): ParsedSigadFile {
    const f = SIGAD_LIBRO_VENTAS_V1;
    const lines: { excelRow: number; line: BookLine }[] = [];
    let headers: Record<string, string> = {};
    for (const matrix of matrices) {
      const headerCells = (matrix[0] ?? []).map((v) => String(v ?? ''));
      const position: Record<string, number> = {};
      for (const [key, expected] of Object.entries(f.headers)) {
        const index = headerCells.findIndex((h) => normalizeHeader(h) === expected);
        if (index >= 0) position[key] = index;
      }
      headers = { ...headers, ...Object.fromEntries(Object.entries(position).map(([key, i]) => [key, headerCells[i]])) };
      const missing = f.required.filter((key) => !(key in position)).map((key) => `Falta la columna ${f.labels[key]}.`);
      if (missing.length) return { signature: '', headers, rows: [], errors: missing, inactive: 0 };

      for (let r = 1; r < matrix.length; r++) {
        const line: BookLine = Object.fromEntries(Object.keys(f.headers).map((key) => [key, this.cell(key, key in position ? matrix[r]?.[position[key]] : null)]));
        if (Object.values(line).every((v) => v === null)) continue;
        lines.push({ excelRow: r + 1, line });
      }
    }
    if (lines.length === 0) return { signature: '', headers, rows: [], errors: ['El archivo no contiene documentos bajo los encabezados.'], inactive: 0 };

    const known = [...f.documentTypes, ...f.pendingTypes];
    const unsupported = [...new Set(lines.map((l) => l.line['type'] ?? ''))].filter((t) => !known.includes(t));
    const errors = unsupported.length ? [`El archivo trae tipos que no son del libro de ventas (${unsupported.join(', ')}).`] : [];
    const rows = groupSaleDocuments(lines);

    return { signature: errors.length ? '' : f.code, headers, rows, errors, inactive: 0, periods: periodsOf(lines.map((l) => l.line)), periodCounts: periodCountsOf(rows) };
  }

  private cell(key: string, raw: unknown): string | null {
    if (raw === null || raw === undefined || raw === '') return null;
    if (key === 'date' && typeof raw === 'number') return XLSX.SSF.format('yyyy-mm-dd', raw);
    const text = String(raw).trim();

    return text === '' ? null : text;
  }

  buildTemplateFile(): Blob {
    const f = SIGAD_LIBRO_VENTAS_V1;
    const wb = XLSX.utils.book_new();
    for (const name of f.sheetNames) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([Object.keys(f.headers).map((k) => f.labels[k])]), name);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
      [`Libro de Ventas · formato ${f.code}`], [''],
      ['Una línea de asiento por fila; las líneas con el mismo Tipo y Número forman un documento.'],
      ['Tipo', 'DE33, DE34, DE56 o DE61. TCNC y TCND (hoja NotaCobro) quedan omitidas por ahora.'],
      ['Fecha', 'Se conserva en cada venta; el periodo de todas se elige al importar.'],
      ['Rut Cliente', 'El cliente debe existir como ficha (paso 1).'],
    ]), 'Instrucciones');

    return new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  private fail(message: string): ParsedSigadFile {
    return { signature: '', headers: {}, rows: [], errors: [message], inactive: 0 };
  }
}
