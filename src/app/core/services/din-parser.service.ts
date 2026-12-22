import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { ImportFileParser } from '../imports/import-kind';
import { normalizeHeader } from '../imports/sigad-clientes-v1';
import { SIGAD_DIN_V1 } from '../imports/sigad-din-v1';
import { ParsedCell, ParsedSigadFile, ParsedSigadRow } from '../models/consignee-import.model';

const MAX_BYTES = 10 * 1024 * 1024;
const ITEMS_REQUIRED = 'Cargue el archivo de ítems (Declaraciones Datos Items DI).';
type Cells = Record<string, string | null>;
/** Fila de la DIN: la cabecera es un objeto (no una lista), por eso el cast a las columnas genéricas. */
const dinColumns = (header: Cells, items: Cells[]) => ({ header, items }) as unknown as Record<string, ParsedCell>;

/**
 * Lee en el navegador las dos planillas de DIN de SIGAD: datos generales (archivo principal) e ítems (complementario,
 * obligatorio). Envía una fila por DIN con su cabecera e ítems, solo con las claves del formato.
 */
@Injectable({ providedIn: 'root' })
export class DinParserService implements ImportFileParser {
  /** Encabezados leídos del archivo de ítems, para la creación de la sesión. */
  itemHeaders: Record<string, string> = {};

  async parse(file: File): Promise<ParsedSigadFile> {
    const matrix = await this.read(file);
    return typeof matrix === 'string' ? this.fail(matrix) : this.fromGeneral(matrix);
  }

  async withCompanion(parsed: ParsedSigadFile, companion: File | null): Promise<ParsedSigadFile> {
    if (!companion) return { ...parsed, errors: [...parsed.errors, ITEMS_REQUIRED], signature: '' };
    const matrix = await this.read(companion);
    return typeof matrix === 'string' ? { ...parsed, errors: [...parsed.errors, matrix], signature: '' } : this.joinItems(parsed, matrix);
  }

  /** Separado para probarlo sin archivos. Sin el archivo de ítems la lectura queda incompleta (sin firma). */
  fromGeneral(matrix: unknown[][]): ParsedSigadFile {
    const { headers, position, missing } = this.locate(matrix, SIGAD_DIN_V1.general, SIGAD_DIN_V1.requiredGeneral, 'datos generales');
    if (missing.length) return { signature: '', headers, rows: [], errors: missing, inactive: 0 };
    const rows: ParsedSigadRow[] = [];
    for (let r = 1; r < matrix.length; r++) {
      const header = this.cells(matrix[r], position, Object.keys(SIGAD_DIN_V1.general));
      if (Object.values(header).every((v) => v === null)) continue;
      rows.push({ row_number: r + 1, columns: dinColumns(header, []) });
    }
    const periods = [...new Set(rows.map((row) => String((row.columns['header'] as unknown as Cells)['fecha_aceptacion'] ?? '').slice(0, 7)).filter((p) => /^\d{4}-\d{2}$/.test(p)))].sort();

    return { signature: '', headers, rows, errors: [], inactive: 0, periods };
  }

  joinItems(general: ParsedSigadFile, matrix: unknown[][]): ParsedSigadFile {
    const { headers, position, missing } = this.locate(matrix, SIGAD_DIN_V1.items, SIGAD_DIN_V1.requiredItems, 'ítems');
    this.itemHeaders = headers;
    if (missing.length) return { ...general, errors: [...general.errors, ...missing], signature: '' };

    const byDispatch = new Map<string, Cells[]>();
    for (let r = 1; r < matrix.length; r++) {
      const item = this.cells(matrix[r], position, Object.keys(SIGAD_DIN_V1.items));
      if (Object.values(item).every((v) => v === null)) continue;
      const key = item['despacho'] ?? '';
      byDispatch.set(key, [...(byDispatch.get(key) ?? []), item]);
    }
    const known = new Set<string>();
    const rows: ParsedSigadRow[] = general.rows.map((row) => {
      const key = String((row.columns['header'] as unknown as Cells)['despacho'] ?? '');
      known.add(key);
      return { ...row, columns: dinColumns(row.columns['header'] as unknown as Cells, byDispatch.get(key) ?? []) };
    });
    const withoutItems = rows.filter((row) => !(row.columns['items'] as Cells[]).length).length;
    const orphans = [...byDispatch.keys()].filter((k) => !known.has(k)).length;
    const notes = [
      ...(withoutItems ? [`${withoutItems} DIN sin ítems`] : []),
      ...(orphans ? [`${orphans} despacho del archivo de ítems sin datos generales`] : []),
    ];

    return {
      ...general, rows, errors: general.errors, signature: general.errors.length ? '' : SIGAD_DIN_V1.code,
      companionNote: notes.length ? `Atención: ${notes.join(' y ')}. Pida a SIGAD ambos archivos con el mismo criterio (fecha de aceptación).` : undefined,
    };
  }

  buildTemplateFile(): Blob {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([Object.values(SIGAD_DIN_V1.general)]), 'Datos Generales');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([Object.values(SIGAD_DIN_V1.items)]), 'Items DI');
    return new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  private async read(file: File): Promise<unknown[][] | string> {
    if (!/\.(xls|xlsx)$/i.test(file.name)) return 'El archivo debe ser .xls o .xlsx.';
    if (file.size > MAX_BYTES) return 'El archivo supera los 10 MB.';
    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const name = workbook.SheetNames[0];
    if (!name) return 'El archivo no contiene hojas.';
    return XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[name], { header: 1, raw: true, defval: null });
  }

  private locate(matrix: unknown[][], map: Record<string, string>, required: string[], fileLabel: string) {
    const headerCells = (matrix[0] ?? []).map((v) => String(v ?? ''));
    const position: Record<string, number> = {};
    for (const [key, expected] of Object.entries(map)) {
      const index = headerCells.findIndex((h) => normalizeHeader(h) === expected);
      if (index >= 0) position[key] = index;
    }
    const headers = Object.fromEntries(Object.entries(position).map(([key, i]) => [key, headerCells[i]]));
    const missing = required.filter((key) => !(key in position)).map((key) => `Falta la columna ${map[key]} en el archivo de ${fileLabel}.`);
    return { headers, position, missing };
  }

  private cells(row: unknown[] | undefined, position: Record<string, number>, keys: string[]): Cells {
    return Object.fromEntries(keys.map((key) => [key, this.cell(key, key in position ? row?.[position[key]] : null)]));
  }

  private cell(key: string, raw: unknown): string | null {
    if (raw === null || raw === undefined || raw === '') return null;
    if (SIGAD_DIN_V1.dateKeys.includes(key)) return this.toDate(raw);
    const text = String(raw).trim();
    return text === '' ? null : text;
  }

  private toDate(raw: unknown): string | null {
    if (typeof raw === 'number') return XLSX.SSF.format('yyyy-mm-dd', raw);
    if (raw instanceof Date) return raw.toISOString().slice(0, 10);
    const text = String(raw ?? '').trim();
    const dmy = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(text);
    return dmy ? `${dmy[3]}-${dmy[2]}-${dmy[1]}` : /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
  }

  private fail(message: string): ParsedSigadFile {
    return { signature: '', headers: {}, rows: [], errors: [message], inactive: 0 };
  }
}
