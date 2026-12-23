import { Injectable } from '@angular/core';
import { SIGAD_LIBRO_EGRESOS_V1 } from '../imports/sigad-libro-egresos-v1';
import { SigadBookFormat } from '../imports/sigad-libro-v1';
import { TransferBookParserService } from './transfer-book-parser.service';

/** Lee en el navegador el Libro de Egresos de SIGAD: el lector del paso 8 con el formato TCE. */
@Injectable({ providedIn: 'root' })
export class EgressBookParserService extends TransferBookParserService {
  protected override readonly format: SigadBookFormat = SIGAD_LIBRO_EGRESOS_V1;
}
