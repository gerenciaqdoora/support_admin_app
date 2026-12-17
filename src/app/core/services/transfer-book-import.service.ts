import { HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { SIGAD_LIBRO_V1 } from '../imports/sigad-libro-v1';
import { ConsigneeImportSession, Paginated, ParsedSigadFile } from '../models/consignee-import.model';
import {
  AuxiliaryOption, CostCenterOption, RememberCodeResult, SigadCodeRow, TransferBookAccountSummary, TransferBookItem, TransferBookItemEdit,
} from '../models/transfer-book-import.model';
import { ApiEnvelope, ImportRequirementsBase, ImportSessionApi } from './import-session-api';

/** Paso 8: Libro de Traspasos (v1/support/companies/{id}/aduana/transfer-book-import). */
@Injectable({ providedIn: 'root' })
export class TransferBookImportService extends ImportSessionApi<TransferBookItem, TransferBookItemEdit> {
  protected readonly segment: string = 'transfer-book-import';
  /** Formato que se declara al crear la sesión (el libro de ventas lo cambia). */
  protected readonly formatCode: string = SIGAD_LIBRO_V1.code;

  requirements(companyId: number) { return this.data(this._http.get<ApiEnvelope<ImportRequirementsBase>>(`${this.prefix(companyId)}/requirements`)); }

  createSession(companyId: number, file: File, parsed: ParsedSigadFile, replace: boolean) {
    const form = new FormData();
    form.append('file', file);
    form.append('file_name', file.name);
    form.append('total_rows', String(parsed.rows.length));
    form.append('format_code', this.formatCode);
    form.append('signature', parsed.signature);
    form.append('column_headers', JSON.stringify(parsed.headers));
    form.append('period', parsed.period ?? '');
    form.append('replace', replace ? '1' : '0');
    return this.data(this._http.post<ApiEnvelope<ConsigneeImportSession>>(`${this.prefix(companyId)}/session`, form));
  }

  /** Una fila por cuenta del archivo: configuración, qué trae el archivo, observaciones y movimientos previos sin auxiliar. */
  accounts(companyId: number, sessionId: number) {
    return this.data(this._http.get<ApiEnvelope<TransferBookAccountSummary[]>>(`${this.prefix(companyId)}/session/${sessionId}/accounts`));
  }

  /** Cambia el tipo de auxiliar de la cuenta (servicio dueño en el servidor) y reevalúa la sesión. */
  configureAccount(companyId: number, sessionId: number, code: string, kind: 'RUT' | 'CONCEPT') {
    return this.data(this._http.put<ApiEnvelope<TransferBookAccountSummary[]>>(`${this.prefix(companyId)}/session/${sessionId}/accounts/${code}/kind`, { kind }));
  }

  /** Asocia una ficha existente de la empresa a la cuenta y reevalúa la sesión. */
  associate(companyId: number, sessionId: number, code: string, auxiliaryId: number) {
    return this.data(this._http.post<ApiEnvelope<TransferBookAccountSummary[]>>(`${this.prefix(companyId)}/session/${sessionId}/accounts/${code}/associate`, { auxiliary_id: auxiliaryId }));
  }

  auxiliaryOptions(companyId: number, sessionId: number, code: string, search: string) {
    const params = new HttpParams().set('search', search);
    return this.data(this._http.get<ApiEnvelope<AuxiliaryOption[]>>(`${this.prefix(companyId)}/session/${sessionId}/accounts/${code}/auxiliaries`, { params }));
  }

  /** Códigos SIGAD de la sesión por (cuenta, código): por resolver (con sugerencia) o recordados en esta sesión. */
  sigadCodes(companyId: number, sessionId: number, query: { status: 'unknown' | 'remembered'; page: number; size: number; accountCode?: string | null }) {
    let params = new HttpParams().set('status', query.status).set('page', query.page).set('size', query.size);
    if (query.accountCode) params = params.set('account_code', query.accountCode);
    return this.data(this._http.get<ApiEnvelope<Paginated<SigadCodeRow>>>(`${this.prefix(companyId)}/session/${sessionId}/codes`, { params }));
  }

  /** Recuerda el código de análisis de la cuenta para la ficha: sus líneas (y los libros siguientes) se resuelven por código. */
  rememberCode(companyId: number, sessionId: number, accountCode: string, analysisCode: string, auxiliaryId: number) {
    return this.data(this._http.post<ApiEnvelope<RememberCodeResult>>(`${this.prefix(companyId)}/session/${sessionId}/codes/remember`,
      { account_code: accountCode, analysis_code: analysisCode, auxiliary_id: auxiliaryId }));
  }

  /** Deshace un código recordado en esta sesión (los comprobantes ya importados no cambian). */
  forgetCode(companyId: number, sessionId: number, accountCode: string, analysisCode: string) {
    return this.data(this._http.post<ApiEnvelope<RememberCodeResult>>(`${this.prefix(companyId)}/session/${sessionId}/codes/forget`,
      { account_code: accountCode, analysis_code: analysisCode }));
  }

  costCenters(companyId: number) { return this.data(this._http.get<ApiEnvelope<CostCenterOption[]>>(`${this.prefix(companyId)}/cost-centers`)); }
}
