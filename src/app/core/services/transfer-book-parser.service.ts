import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { ImportFileParser } from '../imports/import-kind';
import { normalizeHeader } from '../imports/sigad-clientes-v1';
import { BookLine, SIGAD_LIBRO_V1, SigadBookFormat, groupVouchers, periodsOf } from '../imports/sigad-libro-v1';
import { ParsedSigadFile } from '../models/consignee-import.model';

const MAX_BYTES = 10 * 1024 * 1024;

/** Columnas del libro que el proceso no usa y que traen nombres de personas: se validan en el encabezado pero no se envían (minimización). */
const NOT_SENT = ['counterpart'];

/** Lee en el navegador un libro de SIGAD de 17 columnas (por defecto el de Traspasos) y lo agrupa por comprobante (una fila por número). */
@Injectable({ providedIn: 'root' })
export class TransferBookParserService implements ImportFileParser {
  protected readonly format: SigadBookFormat = SIGAD_LIBRO_V1;

  async parse(file: File): Promise<ParsedSigadFile> {
    if (!/\.(xls|xlsx)$/i.test(file.name)) return this.fail('El archivo debe ser .xls o .xlsx.');
    if (file.size > MAX_BYTES) return this.fail('El archivo supera los 10 MB.');

    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const sheet = workbook.Sheets[this.format.sheetName] ?? workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet) return this.fail('El archivo no contiene hojas.');

    // raw: true conserva el serial de la fecha; se formatea aquí (no depende del formato de la celda).
    return this.fromMatrix(XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: null }));
  }

  /** Separado de parse() para probarlo sin archivos. */
  fromMatrix(matrix: unknown[][]): ParsedSigadFile {
    const f = this.format;
    const headerCells = (matrix[0] ?? []).map((v) => String(v ?? ''));
    const position: Record<string, number> = {};
    for (const [key, expected] of Object.entries(f.headers)) {
      const index = headerCells.findIndex((h) => normalizeHeader(h) === expected);
      if (index >= 0) position[key] = index;
    }
    const headers = Object.fromEntries(Object.entries(position).map(([key, i]) => [key, headerCells[i]]));
    const errors = f.required.filter((key) => !(key in position)).map((key) => `Falta la columna ${f.labels[key]}.`);
    if (errors.length) return { signature: '', headers, rows: [], errors, inactive: 0 };

    const lines: { excelRow: number; line: BookLine }[] = [];
    for (let r = 1; r < matrix.length; r++) {
      const keys = Object.keys(f.headers).filter((key) => !f.omit.includes(key));
      const line: BookLine = Object.fromEntries(keys.map((key) => [key, NOT_SENT.includes(key) ? null : this.cell(key, key in position ? matrix[r]?.[position[key]] : null)]));
      if (Object.values(line).every((v) => v === null)) continue;
      lines.push({ excelRow: r + 1, line });
    }
    if (lines.length === 0) return { signature: '', headers, rows: [], errors: ['El archivo no contiene comprobantes bajo los encabezados.'], inactive: 0 };

    const unsupported = [...new Set(lines.map((l) => l.line['type'] ?? ''))].filter((t) => !f.supportedTypes.includes(t));
    if (unsupported.length) errors.push(`El archivo trae comprobantes que no son ${f.typeLabel} (${unsupported.join(', ')}).`);

    return { signature: errors.length ? '' : f.code, headers, rows: groupVouchers(lines), errors, inactive: 0, periods: periodsOf(lines.map((l) => l.line)) };
  }

  private cell(key: string, raw: unknown): string | null {
    if (raw === null || raw === undefined || raw === '') return null;
    if (key === 'date' && typeof raw === 'number') return XLSX.SSF.format('yyyy-mm-dd', raw);
    const text = String(raw).trim();

    return text === '' ? null : text;
  }

  buildTemplateFile(): Blob {
    const f = this.format;
    const sheet = XLSX.utils.aoa_to_sheet([Object.keys(f.headers).map((k) => f.labels[k])]);
    const help = XLSX.utils.aoa_to_sheet([
      [`${f.title} · formato ${f.code}`], [''],
      ['Una línea de asiento por fila; las líneas con el mismo Número forman un comprobante.'],
      ['Tipo', f.typeHelp],
      ['Fecha', 'Todas las del archivo deben pertenecer al mes elegido al importar.'],
      ['Debe / Haber', 'Un monto por línea; cada comprobante debe cuadrar.'],
      ['CodAnálisis', 'Código SIGAD del auxiliar en esa cuenta (se busca primero por este dato).'],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, f.sheetName);
    XLSX.utils.book_append_sheet(wb, help, 'Instrucciones');

    return new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  private fail(message: string): ParsedSigadFile {
    return { signature: '', headers: {}, rows: [], errors: [message], inactive: 0 };
  }
}
