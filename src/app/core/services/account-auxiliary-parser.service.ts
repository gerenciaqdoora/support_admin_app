import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { CUENTA_AUXILIARES_V1, normalizeHeader } from '../imports/cuenta-auxiliares-v1';
import { ParsedSigadFile, ParsedSigadRow } from '../models/consignee-import.model';

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_ROWS = 20000;

/** Lee en el navegador el archivo de SIGAD de una cuenta mayor: detecta la cuenta, las columnas por su cabecera y las filas. */
@Injectable({ providedIn: 'root' })
export class AccountAuxiliaryParserService {
  async parse(file: File): Promise<ParsedSigadFile> {
    if (!/\.(xls|xlsx)$/i.test(file.name)) return this.fail('El archivo debe ser .xls o .xlsx.');
    if (file.size > MAX_BYTES) return this.fail('El archivo supera los 10 MB.');

    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet) return this.fail('El archivo no contiene hojas.');

    return this.fromMatrix(XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: null }));
  }

  /** Separado de parse() para probarlo sin archivos. */
  fromMatrix(matrix: unknown[][]): ParsedSigadFile {
    const f = CUENTA_AUXILIARES_V1;
    const errors: string[] = [];

    const accountCode = this.findAccountCode(matrix);
    if (!accountCode) errors.push('No se encontró la cuenta mayor del archivo (celda «Cuenta Mayor:»).');

    const headerIndex = matrix.findIndex((row) => row.some((cell) => normalizeHeader(cell) === f.headers['code']));
    const position: Record<string, number> = {};
    const headers: Record<string, string> = {};
    if (headerIndex >= 0) {
      matrix[headerIndex].forEach((cell, index) => {
        const normalized = normalizeHeader(cell);
        for (const [key, expected] of Object.entries(f.headers)) {
          if (normalized === expected && !(key in position)) {
            position[key] = index;
            headers[key] = String(cell).trim();
          }
        }
      });
    }
    for (const key of f.required) {
      if (!(key in position)) errors.push(`Falta la columna ${f.labels[key]}.`);
    }

    const rows: ParsedSigadRow[] = [];
    if (errors.length === 0) {
      for (let r = headerIndex + 1; r < matrix.length; r++) {
        const columns = Object.fromEntries(Object.keys(f.headers).map((key) => {
          const raw = key in position ? matrix[r]?.[position[key]] : null;
          const text = raw === null || raw === undefined ? '' : String(raw).replace(/\s+/g, ' ').trim();
          return [key, text === '' ? null : text];
        }));
        if (columns['code'] === null && columns['name'] === null) continue;
        rows.push({ row_number: r + 1, columns });
      }
      if (rows.length === 0) errors.push('El archivo no contiene auxiliares bajo los encabezados.');
      if (rows.length > MAX_ROWS) errors.push('El archivo supera el máximo de 20.000 filas por importación.');
    }

    return {
      signature: errors.length === 0 ? f.code : '', headers, rows, errors, inactive: 0,
      account_code: accountCode ?? undefined, has_rut_column: 'rut' in position,
    };
  }

  /** Plantilla vacía con el layout de SIGAD. */
  buildTemplateFile(): Blob {
    const sheet = XLSX.utils.aoa_to_sheet([
      ['Sistema de Contabilidad'], [''], ['Cuenta Mayor:', '1101014'], ['Código', 'Descripción', 'Rut'],
    ]);
    sheet['!cols'] = [{ wch: 14 }, { wch: 48 }, { wch: 14 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'sigad');

    return new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /** La cuenta mayor está en la primera fila con «Cuenta Mayor:»: es el primer número a la derecha de esa celda. */
  private findAccountCode(matrix: unknown[][]): string | null {
    for (const row of matrix.slice(0, 8)) {
      const at = row.findIndex((cell) => /^CUENTA MAYOR:?$/.test(normalizeHeader(cell)));
      if (at < 0) continue;
      const value = row.slice(at + 1).find((cell) => cell !== null && cell !== undefined && String(cell).trim() !== '');
      const digits = String(value ?? '').replace(/\D/g, '');
      if (digits) return digits;
    }
    return null;
  }

  private fail(message: string): ParsedSigadFile {
    return { signature: '', headers: {}, rows: [], errors: [message], inactive: 0 };
  }
}
