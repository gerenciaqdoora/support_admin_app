import { Injectable, inject } from '@angular/core';
import { ConsigneeImportSession, ParsedSigadFile } from '../models/consignee-import.model';
import { DinCatalogPreview, DinImportItem, NormalizedDin } from '../models/din-import.model';
import { SIGAD_DIN_V1 } from '../imports/sigad-din-v1';
import { ApiEnvelope, ImportRequirementsBase, ImportSessionApi } from './import-session-api';
import { DinParserService } from './din-parser.service';

/** Paso 14: DIN de SIGAD (v1/support/companies/{id}/aduana/din-import). Una sesión por mes de aceptación. */
@Injectable({ providedIn: 'root' })
export class DinImportService extends ImportSessionApi<DinImportItem, NormalizedDin> {
  protected readonly segment = 'din-import';
  private readonly _parser = inject(DinParserService);

  requirements(companyId: number) { return this.data(this._http.get<ApiEnvelope<ImportRequirementsBase>>(`${this.prefix(companyId)}/requirements`)); }

  /** El archivo de datos generales va como respaldo original; los encabezados de ambos archivos, para validar el formato. */
  createSession(companyId: number, file: File, parsed: ParsedSigadFile, replace: boolean) {
    const form = new FormData();
    form.append('file', file);
    form.append('file_name', file.name);
    form.append('total_rows', String(parsed.rows.length));
    form.append('format_code', SIGAD_DIN_V1.code);
    form.append('signature', parsed.signature);
    form.append('column_headers', JSON.stringify(parsed.headers));
    form.append('item_headers', JSON.stringify(this._parser.itemHeaders));
    form.append('period', parsed.period ?? '');
    form.append('replace', replace ? '1' : '0');
    return this.data(this._http.post<ApiEnvelope<ConsigneeImportSession>>(`${this.prefix(companyId)}/session`, form));
  }

  /** Por rol: cuántos consignatarios, consignantes, transportistas y emisores se enlazan o se crean. */
  catalogPreview(companyId: number, sessionId: number) {
    return this.data(this._http.get<ApiEnvelope<DinCatalogPreview[]>>(`${this.prefix(companyId)}/session/${sessionId}/catalog-preview`));
  }
}
