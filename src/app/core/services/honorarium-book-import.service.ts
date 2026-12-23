import { Injectable } from '@angular/core';
import { SIGAD_LIBRO_HONORARIOS_V1 } from '../imports/sigad-libro-honorarios-v1';
import { TransferBookAccountSummary } from '../models/transfer-book-import.model';
import { ApiEnvelope } from './import-session-api';
import { TransferBookImportService } from './transfer-book-import.service';

/** Paso 11: Libro de Honorarios (v1/support/companies/{id}/aduana/honorarium-book-import). Mismas operaciones que el paso 8 y dos por cuenta. */
@Injectable({ providedIn: 'root' })
export class HonorariumBookImportService extends TransferBookImportService {
  protected override readonly segment: string = 'honorarium-book-import';
  protected override readonly formatCode: string = SIGAD_LIBRO_HONORARIOS_V1.code;

  /** Auxiliar para todas las líneas sin auxiliar de la cuenta (debe estar asociado a ella). */
  defaultAuxiliary(companyId: number, sessionId: number, code: string, auxiliaryId: number) {
    return this.data(this._http.post<ApiEnvelope<TransferBookAccountSummary[]>>(`${this.prefix(companyId)}/session/${sessionId}/accounts/${code}/default-auxiliary`, { auxiliary_id: auxiliaryId }));
  }

  /** Asocia a la cuenta con RUT los prestadores de los documentos que aún no lo están. */
  associateIssuers(companyId: number, sessionId: number, code: string) {
    return this.data(this._http.post<ApiEnvelope<TransferBookAccountSummary[]>>(`${this.prefix(companyId)}/session/${sessionId}/accounts/${code}/associate-issuers`, {}));
  }
}
