import { Injectable } from '@angular/core';
import { DisbursementImportParserService } from './disbursement-import-parser.service';

/**
 * Lee el archivo de SIGAD de Desembolsos por pagar (cuenta 2101030): el mismo lector de Desembolsos, pero la cuenta exige auxiliares con RUT,
 * así que la columna Rut es opcional (hoy SIGAD no la trae: el backend cruza por nombre o Soporte digita el RUT).
 */
@Injectable({ providedIn: 'root' })
export class PayableDisbursementImportParserService extends DisbursementImportParserService {
  protected override readonly allowsRut = true;
  protected override readonly templateAccount = '2101030';
}
