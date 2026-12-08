import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { ImportWizardOverview, NotApplicableReasonType } from '../models/import-wizard.model';

interface ApiEnvelope<T> { data: T; message: string; }

/** Asistente de importaciones de Aduana (v1/support/companies/{id}/aduana/imports). */
@Injectable({ providedIn: 'root' })
export class ImportWizardService {
  private _http = inject(HttpClient);

  private prefix(companyId: number): string {
    return `/api/v1/support/companies/${companyId}/aduana/imports`;
  }

  private data(obs: Observable<ApiEnvelope<ImportWizardOverview>>): Observable<ImportWizardOverview> {
    return obs.pipe(map((r) => r.data));
  }

  overview(companyId: number) {
    return this.data(this._http.get<ApiEnvelope<ImportWizardOverview>>(this.prefix(companyId)));
  }

  /** Declaración obligatoria con motivo: no hay «No aplica» sin explicación. */
  markNotApplicable(companyId: number, stepCode: string, declaration: { reason_type: NotApplicableReasonType; reason: string }) {
    return this.data(this._http.put<ApiEnvelope<ImportWizardOverview>>(`${this.prefix(companyId)}/steps/${stepCode}/not-applicable`, declaration));
  }

  unmarkNotApplicable(companyId: number, stepCode: string) {
    return this.data(this._http.delete<ApiEnvelope<ImportWizardOverview>>(`${this.prefix(companyId)}/steps/${stepCode}/not-applicable`));
  }

  /** Cierre manual de un paso repetible (auxiliares por cuenta). */
  markFinished(companyId: number, stepCode: string) {
    return this.data(this._http.put<ApiEnvelope<ImportWizardOverview>>(`${this.prefix(companyId)}/steps/${stepCode}/finished`, {}));
  }

  unmarkFinished(companyId: number, stepCode: string) {
    return this.data(this._http.delete<ApiEnvelope<ImportWizardOverview>>(`${this.prefix(companyId)}/steps/${stepCode}/finished`));
  }
}
