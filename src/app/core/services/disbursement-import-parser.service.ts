import { Injectable, inject } from '@angular/core';
import * as XLSX from 'xlsx';
import { DESEMBOLSOS_V1 } from '../imports/desembolsos-v1';
import { ImportFileParser } from '../imports/import-kind';
import { ParsedSigadFile } from '../models/consignee-import.model';
import { AccountAuxiliaryParserService } from './account-auxiliary-parser.service';

/** Lee el archivo de SIGAD de Desembolsos: el lector por cuenta, más la cuenta mayor en cada fila y sin columna Rut (son conceptos). */
@Injectable({ providedIn: 'root' })
export class DisbursementImportParserService implements ImportFileParser {
  protected readonly _base = inject(AccountAuxiliaryParserService);
  /** Los roles con RUT aceptan la columna Rut; los de concepto la rechazan. */
  protected readonly allowsRut: boolean = false;
  /** Cuenta mayor que muestra la plantilla descargable. */
  protected readonly templateAccount: string = '1101014';

  async parse(file: File): Promise<ParsedSigadFile> {
    return this.adapt(await this._base.parse(file));
  }

  /** Separado de parse() para probarlo sin archivos. */
  adapt(parsed: ParsedSigadFile): ParsedSigadFile {
    if (parsed.errors.length > 0) return parsed;
    if (parsed.has_rut_column && !this.allowsRut) {
      return { ...parsed, signature: '', rows: [], errors: ['El archivo de Desembolsos no debe traer la columna Rut: los desembolsos son auxiliares de concepto.'] };
    }
    const rows = parsed.rows.map((row) => ({ ...row, columns: { ...row.columns, account_code: parsed.account_code ?? null } }));

    return { ...parsed, signature: DESEMBOLSOS_V1.code, rows };
  }

  /** Plantilla vacía con el layout de SIGAD (sin columna Rut). */
  buildTemplateFile(): Blob {
    const sheet = XLSX.utils.aoa_to_sheet([['Sistema de Contabilidad'], [''], ['Cuenta Mayor:', this.templateAccount], ['Código', 'Descripción']]);
    sheet['!cols'] = [{ wch: 14 }, { wch: 48 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'sigad');

    return new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
}
