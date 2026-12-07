import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PayableDisbursementImportService } from './payable-disbursement-import.service';

describe('PayableDisbursementImportService', () => {
  function setup() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    return { api: TestBed.inject(PayableDisbursementImportService), http: TestBed.inject(HttpTestingController) };
  }
  const base = '/api/v1/support/companies/5/aduana/payable-disbursement-import';

  it('lee los requisitos del endpoint de desembolsos por pagar', () => {
    const { api, http } = setup();
    let result: unknown;
    api.requirements(5).subscribe((r) => (result = r));
    http.expectOne(`${base}/requirements`).flush({ data: { ready: true, blockers: [] }, message: 'ok' });
    expect(result).toEqual({ ready: true, blockers: [] });
  });

  it('crea la sesión con el formato DESEMBOLSOS_V1', () => {
    const { api, http } = setup();
    api.createSession(5, new File(['x'], 'd.xls'), { signature: 'DESEMBOLSOS_V1', headers: { code: 'Código' }, rows: [], errors: [], inactive: 0 }, false).subscribe();
    const req = http.expectOne(`${base}/session`);
    expect((req.request.body as FormData).get('format_code')).toBe('DESEMBOLSOS_V1');
    req.flush({ data: {}, message: 'ok' });
  });

  it('reasigna la cuenta maestra desde la sesión', () => {
    const { api, http } = setup();
    api.reassignMasterAccount(5, 9).subscribe();
    const req = http.expectOne(`${base}/session/9/master-account`);
    expect(req.request.method).toBe('PUT');
    req.flush({ data: { id: 9 }, message: 'ok' });
  });
});
