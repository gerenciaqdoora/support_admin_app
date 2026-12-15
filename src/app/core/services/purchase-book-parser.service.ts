import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { ImportFileParser } from '../imports/import-kind';
import { normalizeHeader } from '../imports/sigad-clientes-v1';
import { BookLine, periodsOf } from '../imports/sigad-libro-v1';
import {
  SIGAD_LIBRO_COMPRAS_V1, duplicatedDocuments, groupPurchaseDocuments, readOfficialPurchaseBook, withEmissionDates,
} from '../imports/sigad-libro-compras-v1';
import { ParsedSigadFile } from '../models/consignee-import.model';

const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Lee en el navegador el Libro de Compras de SIGAD (archivo LC, hoja Compras) y lo agrupa por documento (tipo + Número).
 * Opcional: el libro de compras oficial de SIGAD, del que solo se toma la fecha de emisión de cada documento (no se envía).
 */
@Injectable({ providedIn: 'root' })
export class PurchaseBookParserService implements ImportFileParser {
  async parse(file: File): Promise<ParsedSigadFile> {
    const matrix = await this.firstMatrix(file, SIGAD_LIBRO_COMPRAS_V1.sheetNames[0]);

    return typeof matrix === 'string' ? this.fail(matrix) : this.fromMatrix(matrix);
  }

  async withCompanion(parsed: ParsedSigadFile, companion: File | null): Promise<ParsedSigadFile> {
    if (!companion) return this.applyOfficialBook(parsed, null);
    const matrix = await this.firstMatrix(companion, null);
    if (typeof matrix === 'string') return { ...this.applyOfficialBook(parsed, null), companionNote: `Libro de compras de SIGAD: ${matrix}` };

    return this.applyOfficialBook(parsed, matrix);
  }

  /** Separado para probarlo sin archivos: la matriz de la hoja Compras con su fila de encabezados. */
  fromMatrix(matrix: unknown[][]): ParsedSigadFile {
    const f = SIGAD_LIBRO_COMPRAS_V1;
    const headerCells = (matrix[0] ?? []).map((v) => String(v ?? ''));
    const position: Record<string, number> = {};
    for (const [key, expected] of Object.entries(f.headers)) {
      const index = headerCells.findIndex((h) => normalizeHeader(h) === expected);
      if (index >= 0) position[key] = index;
    }
    const headers = Object.fromEntries(Object.entries(position).map(([key, i]) => [key, headerCells[i]]));
    const missing = f.required.filter((key) => !(key in position)).map((key) => `Falta la columna ${f.labels[key]}.`);
    if (missing.length) return { signature: '', headers, rows: [], errors: missing, inactive: 0 };

    const lines: { excelRow: number; line: BookLine }[] = [];
    for (let r = 1; r < matrix.length; r++) {
      const line: BookLine = Object.fromEntries(Object.keys(f.headers).map((key) => [key, this.cell(key, key in position ? matrix[r]?.[position[key]] : null)]));
      if (Object.values(line).every((v) => v === null)) continue;
      lines.push({ excelRow: r + 1, line });
    }
    if (lines.length === 0) return { signature: '', headers, rows: [], errors: ['El archivo no contiene documentos bajo los encabezados.'], inactive: 0 };

    const unsupported = [...new Set(lines.map((l) => l.line['type'] ?? ''))].filter((t) => !f.documentTypes.includes(t));
    const rows = withEmissionDates(groupPurchaseDocuments(lines), null).rows;
    const duplicated = duplicatedDocuments(rows);
    const errors = [
      ...(unsupported.length ? [`El archivo trae tipos que no son del libro de compras (${unsupported.join(', ')}).`] : []),
      ...(duplicated ? [`El archivo trae el mismo documento (tipo, folio y proveedor) en ${duplicated + 1} comprobantes: corrija el archivo.`] : []),
    ];

    return { signature: errors.length ? '' : f.code, headers, rows, errors, inactive: 0, periods: periodsOf(lines.map((l) => l.line)) };
  }

  /** Propone la emisión de cada documento desde el libro oficial (matriz de su primera hoja), o la deja supuesta sin él. */
  applyOfficialBook(parsed: ParsedSigadFile, matrix: unknown[][] | null): ParsedSigadFile {
    const book = matrix ? readOfficialPurchaseBook(matrix, (v) => this.toDate(v)) : null;
    const { rows, found } = withEmissionDates(parsed.rows, book);
    const companionNote = book
      ? `Libro de compras de SIGAD: ${found} de ${rows.length} documentos con fecha de emisión.`
      : 'Sin libro de compras de SIGAD: la fecha de emisión se propone igual a la fecha contable y debe confirmarse.';

    return { ...parsed, rows, companionNote };
  }

  buildTemplateFile(): Blob {
    const f = SIGAD_LIBRO_COMPRAS_V1;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([Object.keys(f.headers).map((k) => f.labels[k])]), f.sheetNames[0]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
      [`Libro de Compras · formato ${f.code}`], [''],
      ['Una línea de asiento por fila; las líneas con el mismo Tipo y Número forman un documento.'],
      ['Tipo', 'TCFCE (factura), TCFEE (exenta) o TCCCE (nota de crédito).'],
      ['Fecha', 'Fecha contable de SIGAD: toda fila debe ser del mes que se importa.'],
      ['Rut', 'El proveedor debe existir como ficha (paso 2).'],
      ['Libro de compras de SIGAD', 'Opcional, al importar: propone la fecha de emisión de cada documento.'],
    ]), 'Instrucciones');

    return new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /** Matriz de la hoja indicada (o la primera); un texto si el archivo no sirve. */
  private async firstMatrix(file: File, sheet: string | null): Promise<unknown[][] | string> {
    if (!/\.(xls|xlsx)$/i.test(file.name)) return 'El archivo debe ser .xls o .xlsx.';
    if (file.size > MAX_BYTES) return 'El archivo supera los 10 MB.';
    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const name = sheet && workbook.Sheets[sheet] ? sheet : workbook.SheetNames[0];
    if (!name) return 'El archivo no contiene hojas.';

    // raw: true conserva el serial de las fechas; se formatean en cell()/toDate().
    return XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[name], { header: 1, raw: true, defval: null });
  }

  private cell(key: string, raw: unknown): string | null {
    if (raw === null || raw === undefined || raw === '') return null;
    if (key === 'date') return this.toDate(raw);
    const text = String(raw).trim();

    return text === '' ? null : text;
  }

  private toDate(raw: unknown): string | null {
    if (typeof raw === 'number') return XLSX.SSF.format('yyyy-mm-dd', raw);
    const text = String(raw ?? '').trim();

    return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
  }

  private fail(message: string): ParsedSigadFile {
    return { signature: '', headers: {}, rows: [], errors: [message], inactive: 0 };
  }
}
