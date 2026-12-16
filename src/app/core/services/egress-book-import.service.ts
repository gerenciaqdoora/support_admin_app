import { Injectable } from '@angular/core';
import { SIGAD_LIBRO_EGRESOS_V1 } from '../imports/sigad-libro-egresos-v1';
import { IncomeBookImportService } from './income-book-import.service';

/** Paso 13: Libro de Egresos (v1/support/companies/{id}/aduana/egress-book-import). Mismas operaciones y medios de pago que el paso 12. */
@Injectable({ providedIn: 'root' })
export class EgressBookImportService extends IncomeBookImportService {
  protected override readonly segment: string = 'egress-book-import';
  protected override readonly formatCode: string = SIGAD_LIBRO_EGRESOS_V1.code;
}
