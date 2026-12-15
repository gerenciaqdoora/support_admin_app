import { Injectable } from '@angular/core';
import { SIGAD_LIBRO_COMPRAS_V1 } from '../imports/sigad-libro-compras-v1';
import { TransferBookAccountSummary } from '../models/transfer-book-import.model';
import { ApiEnvelope } from './import-session-api';
import { TransferBookImportService } from './transfer-book-import.service';

/** Paso 10: Libro de Compras (v1/support/companies/{id}/aduana/purchase-book-import). Mismas operaciones que el paso 8 y dos por cuenta. */
@Injectable({ providedIn: 'root' })
export class PurchaseBookImportService extends TransferBookImportService {
  protected override readonly segment: string = 'purchase-book-import';
  protected override readonly formatCode: string = SIGAD_LIBRO_COMPRAS_V1.code;

  /** Auxiliar para todas las líneas sin auxiliar de la cuenta (debe estar asociado a ella). */
  defaultAuxiliary(companyId: number, sessionId: number, code: string, auxiliaryId: number) {
    return this.data(this._http.post<ApiEnvelope<TransferBookAccountSummary[]>>(`${this.prefix(companyId)}/session/${sessionId}/accounts/${code}/default-auxiliary`, { auxiliary_id: auxiliaryId }));
  }

  /** Asocia a la cuenta con RUT los proveedores de los documentos que aún no lo están. */
  associateProviders(companyId: number, sessionId: number, code: string) {
    return this.data(this._http.post<ApiEnvelope<TransferBookAccountSummary[]>>(`${this.prefix(companyId)}/session/${sessionId}/accounts/${code}/associate-providers`, {}));
  }
}
