import { Injectable } from '@angular/core';
import { DisbursementImportParserService } from './disbursement-import-parser.service';

/**
 * Lee el archivo de SIGAD de Desembolsos por pagar (cuenta 2101030): el mismo lector de Desembolsos. La cuenta exige auxiliares de
 * concepto, así que el archivo no debe traer la columna Rut.
 */
@Injectable({ providedIn: 'root' })
export class PayableDisbursementImportParserService extends DisbursementImportParserService {
  protected override readonly templateAccount = '2101030';
}
