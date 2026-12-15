import { Injectable } from '@angular/core';
import { SIGAD_LIBRO_INGRESOS_V1 } from '../imports/sigad-libro-ingresos-v1';
import { SigadBookFormat } from '../imports/sigad-libro-v1';
import { TransferBookParserService } from './transfer-book-parser.service';

/** Lee en el navegador el Libro de Ingresos de SIGAD: el lector del paso 8 con el formato TCI. */
@Injectable({ providedIn: 'root' })
export class IncomeBookParserService extends TransferBookParserService {
  protected override readonly format: SigadBookFormat = SIGAD_LIBRO_INGRESOS_V1;
}
