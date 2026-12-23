import { Injectable } from '@angular/core';
import { SIGAD_LIBRO_INGRESOS_V1 } from '../imports/sigad-libro-ingresos-v1';
import { PaymentDocumentOption } from '../models/income-book-import.model';
import { ApiEnvelope } from './import-session-api';
import { TransferBookImportService } from './transfer-book-import.service';

/** Paso 12: Libro de Ingresos (v1/support/companies/{id}/aduana/income-book-import). Operaciones del paso 8 y los medios de pago. */
@Injectable({ providedIn: 'root' })
export class IncomeBookImportService extends TransferBookImportService {
  protected override readonly segment: string = 'income-book-import';
  protected override readonly formatCode: string = SIGAD_LIBRO_INGRESOS_V1.code;

  /** Medios de pago elegibles: el documento de sistema primero y luego los de caja o banco del Portal Cliente. */
  paymentDocuments(companyId: number) {
    return this.data(this._http.get<ApiEnvelope<PaymentDocumentOption[]>>(`${this.prefix(companyId)}/payment-documents`));
  }
}
