import { Injectable } from '@angular/core';
import { DESEMBOLSOS_V1 } from '../imports/desembolsos-v1';
import { AccountAuxiliaryItem, NormalizedAccountAuxiliary } from '../models/account-auxiliary-import.model';
import { ConsigneeImportSession, ParsedSigadFile } from '../models/consignee-import.model';
import { SupplierImportRequirements } from '../models/supplier-import.model';
import { ApiEnvelope, ImportSessionApi } from './import-session-api';

/** Importación masiva de desembolsos por pagar (v1/support/companies/{id}/aduana/payable-disbursement-import). */
@Injectable({ providedIn: 'root' })
export class PayableDisbursementImportService extends ImportSessionApi<AccountAuxiliaryItem, NormalizedAccountAuxiliary> {
  protected readonly segment = 'payable-disbursement-import';

  requirements(companyId: number) { return this.data(this._http.get<ApiEnvelope<SupplierImportRequirements>>(`${this.prefix(companyId)}/requirements`)); }

  createSession(companyId: number, file: File, parsed: ParsedSigadFile, replace: boolean) {
    const form = new FormData();
    form.append('file', file);
    form.append('file_name', file.name);
    form.append('total_rows', String(parsed.rows.length));
    form.append('format_code', DESEMBOLSOS_V1.code);
    form.append('signature', parsed.signature);
    form.append('column_headers', JSON.stringify(parsed.headers));
    form.append('replace', replace ? '1' : '0');
    return this.data(this._http.post<ApiEnvelope<ConsigneeImportSession>>(`${this.prefix(companyId)}/session`, form));
  }
}
