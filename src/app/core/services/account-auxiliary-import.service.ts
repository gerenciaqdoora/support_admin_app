import { Injectable } from '@angular/core';
import { CUENTA_AUXILIARES_V1 } from '../imports/cuenta-auxiliares-v1';
import { AccountAuxiliaryItem, AccountAuxiliaryRequirements, NormalizedAccountAuxiliary } from '../models/account-auxiliary-import.model';
import { ConsigneeImportSession, ParsedSigadFile } from '../models/consignee-import.model';
import { ApiEnvelope, ImportSessionApi } from './import-session-api';

/** Importación masiva de auxiliares por cuenta (v1/support/companies/{id}/aduana/account-auxiliary-import). */
@Injectable({ providedIn: 'root' })
export class AccountAuxiliaryImportService extends ImportSessionApi<AccountAuxiliaryItem, NormalizedAccountAuxiliary> {
  protected readonly segment = 'account-auxiliary-import';

  requirements(companyId: number) { return this.data(this._http.get<ApiEnvelope<AccountAuxiliaryRequirements>>(`${this.prefix(companyId)}/requirements`)); }

  createSession(companyId: number, file: File, parsed: ParsedSigadFile, replace: boolean) {
    const form = new FormData();
    form.append('file', file);
    form.append('file_name', file.name);
    form.append('total_rows', String(parsed.rows.length));
    form.append('format_code', CUENTA_AUXILIARES_V1.code);
    form.append('signature', parsed.signature);
    form.append('column_headers', JSON.stringify(parsed.headers));
    form.append('account_code', parsed.account_code ?? '');
    form.append('has_rut_column', parsed.has_rut_column ? '1' : '0');
    form.append('replace', replace ? '1' : '0');
    return this.data(this._http.post<ApiEnvelope<ConsigneeImportSession>>(`${this.prefix(companyId)}/session`, form));
  }
}
