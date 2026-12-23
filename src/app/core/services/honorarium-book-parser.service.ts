import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { ImportFileParser } from '../imports/import-kind';
import { normalizeHeader } from '../imports/sigad-clientes-v1';
import { BookLine, periodsOf } from '../imports/sigad-libro-v1';
import { SIGAD_LIBRO_HONORARIOS_V1, duplicatedHonorariumDocuments, groupHonorariumDocuments } from '../imports/sigad-libro-honorarios-v1';
import { ParsedSigadFile } from '../models/consignee-import.model';

const MAX_BYTES = 10 * 1024 * 1024;

/** Lee en el navegador el Libro de Honorarios de SIGAD (archivo LH, hoja Honorarios) y lo agrupa por documento (tipo + Número). */
@Injectable({ providedIn: 'root' })
export class HonorariumBookParserService implements ImportFileParser {
  async parse(file: File): Promise<ParsedSigadFile> {
    if (!/\.(xls|xlsx)$/i.test(file.name)) return this.fail('El archivo debe ser .xls o .xlsx.');
    if (file.size > MAX_BYTES) return this.fail('El archivo supera los 10 MB.');
    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const name = workbook.Sheets[SIGAD_LIBRO_HONORARIOS_V1.sheetNames[0]] ? SIGAD_LIBRO_HONORARIOS_V1.sheetNames[0] : workbook.SheetNames[0];
    if (!name) return this.fail('El archivo no contiene hojas.');

    // raw: true conserva el serial de las fechas; se formatean en cell().
    return this.fromMatrix(XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[name], { header: 1, raw: true, defval: null }));
  }

  /** Separado para probarlo sin archivos: la matriz de la hoja Honorarios con su fila de encabezados. */
  fromMatrix(matrix: unknown[][]): ParsedSigadFile {
    const f = SIGAD_LIBRO_HONORARIOS_V1;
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
      // Solo las 14 columnas del formato: cualquier otra del archivo no se lee ni se envía.
      const line: BookLine = Object.fromEntries(Object.keys(f.headers).map((key) => [key, this.cell(key, key in position ? matrix[r]?.[position[key]] : null)]));
      if (Object.values(line).every((v) => v === null)) continue;
      lines.push({ excelRow: r + 1, line });
    }
    if (lines.length === 0) return { signature: '', headers, rows: [], errors: ['El archivo no contiene documentos bajo los encabezados.'], inactive: 0 };

    const unsupported = [...new Set(lines.map((l) => l.line['type'] ?? ''))].filter((t) => !f.documentTypes.includes(t));
    const rows = groupHonorariumDocuments(lines);
    const duplicated = duplicatedHonorariumDocuments(rows);
    const errors = [
      ...(unsupported.length ? [`El archivo trae tipos que no son del libro de honorarios (${unsupported.join(', ')}).`] : []),
      ...(duplicated ? [`El archivo trae el mismo documento (tipo, folio y prestador) en ${duplicated + 1} comprobantes: corrija el archivo.`] : []),
    ];

    return { signature: errors.length ? '' : f.code, headers, rows, errors, inactive: 0, periods: periodsOf(lines.map((l) => l.line)) };
  }

  buildTemplateFile(): Blob {
    const f = SIGAD_LIBRO_HONORARIOS_V1;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([Object.keys(f.headers).map((k) => f.labels[k])]), f.sheetNames[0]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
      [`Libro de Honorarios · formato ${f.code}`], [''],
      ['Una línea de asiento por fila; las líneas con el mismo Tipo y Número forman un documento.'],
      ['Tipo', 'TCBHE (boleta de honorarios electrónica). TCBHT se lee pero se omite por ahora.'],
      ['Fecha', 'Fecha del libro de SIGAD: toda fila debe ser del mes que se importa. Se propone también como fecha de emisión y se confirma en el modal.'],
      ['Rut', 'El prestador debe existir como emisor (paso 4).'],
    ]), 'Instrucciones');

    return new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  private cell(key: string, raw: unknown): string | null {
    if (raw === null || raw === undefined || raw === '') return null;
    if (key === 'date') return this.toDate(raw);
    const text = String(raw).trim();

    return text === '' ? null : text;
  }

  private toDate(raw: unknown): string | null {
    if (typeof raw === 'number') return XLSX.SSF.format('yyyy-mm-dd', raw);
    if (raw instanceof Date) return raw.toISOString().slice(0, 10);
    const text = String(raw ?? '').trim();

    return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
  }

  private fail(message: string): ParsedSigadFile {
    return { signature: '', headers: {}, rows: [], errors: [message], inactive: 0 };
  }
}
