import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Observable, switchMap } from 'rxjs';
import { TRANSFER_BOOK_ISSUE_LABELS } from '@core/imports/sigad-libro-v1';
import { AuxiliaryOption, TransferBookAccountSummary } from '@core/models/transfer-book-import.model';
import { NotificationService } from '@core/services/notification.service';
import { TransferBookImportService } from '@core/services/transfer-book-import.service';
import { ConfirmService } from '../../../shared/confirm-dialog/confirm.service';
import { DialogFooterComponent } from '../../puc-manager/dialogs/shared/footer/footer.component';
import { DialogHeaderComponent } from '../../puc-manager/dialogs/shared/header/header.component';

export interface TransferBookAccountsDialogData {
  companyId: number;
  sessionId: number;
  api: TransferBookImportService;
  /** Avisa a la vista de trabajo que las filas cambiaron (la sesión se reevaluó). */
  onChanged: () => void;
  /** Solo el libro de ventas: auxiliar para todas las líneas sin auxiliar de la cuenta. */
  defaultAuxiliary?: (code: string, auxiliaryId: number) => Observable<TransferBookAccountSummary[]>;
  /** Solo el libro de ventas: asociar a la cuenta con RUT los clientes de los documentos. */
  associateClients?: (code: string) => Observable<TransferBookAccountSummary[]>;
  /** Solo el libro de compras: asociar a la cuenta con RUT los proveedores de los documentos. */
  associateProviders?: (code: string) => Observable<TransferBookAccountSummary[]>;
  /** Solo el libro de honorarios: asociar a la cuenta con RUT los prestadores de los documentos. */
  associateIssuers?: (code: string) => Observable<TransferBookAccountSummary[]>;
  issueLabels?: Record<string, string>;
}

/** Una fila por cuenta del archivo: cómo trabaja hoy la cuenta, qué trae el libro y qué observaciones genera. Permite resolver una cuenta de una vez. */
@Component({
  selector: 'app-transfer-book-accounts-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogHeaderComponent, DialogFooterComponent],
  template: `
    <div class="standard-dialog-container relative">
      <app-dialog-header title="Cuentas del libro" [showCloseButton]="true" (closeDialog)="close()"></app-dialog-header>

      <div class="standard-dialog-content p-6 space-y-4">
        <p class="text-xs text-slate-600">La configuración de la cuenta manda: si trabaja con auxiliar, cada línea debe llevar uno del tipo exigido y asociado a la cuenta. Aquí se ve qué trae el libro para cada cuenta.</p>

        @if (loading()) {
          <div class="flex items-center gap-3 py-8 justify-center text-sm text-slate-600" role="status">
            <span class="h-6 w-6 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" aria-hidden="true"></span> Cargando cuentas…
          </div>
        } @else if (error()) {
          <p class="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800" role="alert">{{ error() }}</p>
        } @else if (accounts().length === 0) {
          <p class="py-8 text-center text-sm text-slate-500">El archivo no trae cuentas.</p>
        } @else {
          <div class="overflow-x-auto rounded-2xl border border-slate-200">
            <table class="w-full text-xs">
              <caption class="sr-only">Cuentas del libro con su configuración y observaciones</caption>
              <thead class="bg-blue-50 text-blue-700">
                <tr>
                  <th scope="col" class="text-left font-bold px-3 py-2">Cuenta</th>
                  <th scope="col" class="text-left font-bold px-3 py-2">Configuración</th>
                  <th scope="col" class="text-right font-bold px-3 py-2">Líneas</th>
                  <th scope="col" class="text-right font-bold px-3 py-2">Con RUT</th>
                  <th scope="col" class="text-right font-bold px-3 py-2">Con código</th>
                  <th scope="col" class="text-left font-bold px-3 py-2">Observaciones</th>
                  <th scope="col" class="text-left font-bold px-3 py-2">Acción</th>
                </tr>
              </thead>
              <tbody>
                @for (a of accounts(); track a.code) {
                  <tr class="border-t border-slate-200 align-top">
                    <td class="px-3 py-2 font-medium text-slate-800">{{ a.display }}<div class="font-normal text-[11px] text-slate-500">{{ a.name ?? 'No existe en el plan' }}</div></td>
                    <td class="px-3 py-2">{{ kindText(a) }}</td>
                    <td class="px-3 py-2 text-right font-mono">{{ a.lines }}</td>
                    <td class="px-3 py-2 text-right font-mono">{{ a.lines_with_rut }}</td>
                    <td class="px-3 py-2 text-right font-mono">{{ a.lines_with_code }}</td>
                    <td class="px-3 py-2">
                      @for (i of issueList(a); track i.code) {
                        <span class="inline-block mr-1 mb-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-bold">{{ i.label }} · {{ i.count }}</span>
                      } @empty { <span class="text-emerald-700 font-bold">Sin observaciones</span> }
                    </td>
                    <td class="px-3 py-2">
                      @if (a.issues['ACCOUNT_WITHOUT_AUXILIARY']) {
                        <button type="button" (click)="configure(a)" [disabled]="busy()"
                          class="cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[10px] font-black uppercase tracking-widest">
                          Configurar {{ suggestedKind(a) === 'RUT' ? 'con RUT' : 'como concepto' }}
                        </button>
                      } @else if (a.issues['AUXILIARY_NOT_ASSOCIATED'] && data.associateClients && a.kind === 'RUT') {
                        <button type="button" (click)="associateClients(a)" [disabled]="busy()" [class]="primary">Asociar los clientes del libro</button>
                      } @else if (a.issues['AUXILIARY_NOT_ASSOCIATED'] && data.associateProviders && a.kind === 'RUT') {
                        <button type="button" (click)="associateProviders(a)" [disabled]="busy()" [class]="primary">Asociar los proveedores del libro</button>
                      } @else if (a.issues['AUXILIARY_NOT_ASSOCIATED'] && data.associateIssuers && a.kind === 'RUT') {
                        <button type="button" (click)="associateIssuers(a)" [disabled]="busy()" [class]="primary">Asociar los emisores del libro</button>
                      } @else if (a.issues['AUXILIARY_REQUIRED'] && data.defaultAuxiliary) {
                        <div class="space-y-2">
                          @if (a.suggested_auxiliary_id) {
                            <button type="button" (click)="useDefault(a, a.suggested_auxiliary_id, a.suggested_auxiliary_name ?? 'Sugerido', true)" [disabled]="busy()" [class]="primary">Usar {{ a.suggested_auxiliary_name }} (código 1)</button>
                          }
                          <button type="button" (click)="openPicker(a)" [disabled]="busy()" [class]="secondary">Elegir auxiliar para las líneas sin auxiliar</button>
                          @if (pickerCode() === a.code) {
                            <label class="block text-[11px] font-bold text-slate-700" [for]="'def-' + a.code">Buscar auxiliar</label>
                            <input [id]="'def-' + a.code" type="text" autocomplete="off" (input)="search(a, $any($event.target).value)" class="h-9 w-full rounded-lg border border-gray-300 px-3 text-xs" />
                            <ul class="max-h-40 overflow-auto divide-y divide-slate-100">
                              @for (o of options(); track o.id) {
                                <li class="flex items-center justify-between gap-2 py-1.5">
                                  <span class="text-xs">{{ o.name }} <span class="text-[10px] font-bold" [class.text-emerald-700]="o.associated" [class.text-amber-700]="!o.associated">{{ o.associated ? 'Asociado' : 'Se asociará' }}</span></span>
                                  <button type="button" (click)="useDefault(a, o.id, o.name, o.associated)" [disabled]="busy()" [class]="primary">Usar</button>
                                </li>
                              } @empty { <li class="py-1.5 text-[11px] text-slate-500">Sin fichas del tipo de la cuenta con ese nombre.</li> }
                            </ul>
                          }
                        </div>
                      } @else if (a.issues['AUXILIARY_NOT_ASSOCIATED']) {
                        <span class="text-slate-600">{{ a.issues['AUXILIARY_NOT_ASSOCIATED'] }} líneas con auxiliar sin asociar: resuélvalas en cada comprobante.</span>
                      } @else { <span class="text-slate-400">—</span> }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>

      <app-dialog-footer>
        <button type="button" (click)="close()" class="cursor-pointer px-4 py-2 rounded-xl border font-bold">Cerrar</button>
      </app-dialog-footer>
    </div>
  `,
})
export class TransferBookAccountsPanelComponent {
  readonly dialogRef = inject<MatDialogRef<TransferBookAccountsPanelComponent>>(MatDialogRef);
  readonly data = inject<TransferBookAccountsDialogData>(MAT_DIALOG_DATA);
  private readonly _api = this.data.api;
  private readonly _notification = inject(NotificationService);
  private readonly _confirm = inject(ConfirmService);

  readonly accounts = signal<TransferBookAccountSummary[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly pickerCode = signal<string | null>(null);
  readonly options = signal<AuxiliaryOption[]>([]);
  readonly primary = 'cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[10px] font-black uppercase tracking-widest';
  readonly secondary = 'cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-[10px] font-black uppercase tracking-widest';
  private changed = false;

  constructor() {
    this._api.accounts(this.data.companyId, this.data.sessionId).subscribe({
      next: (list) => { this.accounts.set(list); this.loading.set(false); },
      error: (err) => { this.error.set(err?.error?.message ?? 'No se pudieron cargar las cuentas del libro.'); this.loading.set(false); },
    });
  }

  kindText(a: TransferBookAccountSummary): string {
    if (!a.exists) return 'No existe';

    return { NONE: 'Sin auxiliar', RUT: 'Con RUT', CONCEPT: 'De concepto' }[a.kind ?? 'NONE'];
  }

  issueList(a: TransferBookAccountSummary): { code: string; label: string; count: number }[] {
    const labels = this.data.issueLabels ?? TRANSFER_BOOK_ISSUE_LABELS;
    return Object.entries(a.issues).map(([code, count]) => ({ code, label: labels[code] ?? code, count }));
  }

  /** Con RUT si el libro trae más RUT que códigos en la cuenta; si no, de concepto. */
  suggestedKind(a: TransferBookAccountSummary): 'RUT' | 'CONCEPT' {
    return a.lines_with_rut >= a.lines_with_code && a.lines_with_rut > 0 ? 'RUT' : 'CONCEPT';
  }

  configure(a: TransferBookAccountSummary): void {
    const kind = this.suggestedKind(a);
    const kindText = kind === 'RUT' ? 'con RUT o pasaporte' : 'de concepto (sin RUT)';
    const movements = a.movements_without_auxiliary > 0 ? ` Hay ${a.movements_without_auxiliary} movimientos anteriores en esta cuenta sin auxiliar; no se modifican.` : '';
    this._confirm.confirm({
      title: '¿Configurar la cuenta con auxiliar?',
      message: `La cuenta ${a.display} pasará a trabajar con auxiliar ${kindText}. Afecta a todos los comprobantes de esta y de futuras sesiones.${movements}`,
      warning: 'Es un cambio en el plan de la empresa: queda registrado.',
      confirmText: 'Configurar la cuenta',
      tone: 'danger',
    }).subscribe((ok) => {
      if (!ok) return;
      this.busy.set(true);
      this._api.configureAccount(this.data.companyId, this.data.sessionId, a.code, kind).subscribe({
        next: (list) => { this.busy.set(false); this.accounts.set(list); this.changed = true; this._notification.success('Cuenta configurada.'); },
        error: (err) => { this.busy.set(false); this._notification.error(err?.error?.message ?? 'No se pudo configurar la cuenta.'); },
      });
    });
  }

  openPicker(a: TransferBookAccountSummary): void {
    this.pickerCode.set(a.code);
    this.search(a, '');
  }

  search(a: TransferBookAccountSummary, text: string): void {
    this._api.auxiliaryOptions(this.data.companyId, this.data.sessionId, a.code, text.trim()).subscribe({
      next: (list) => this.options.set(list),
      error: (err) => this._notification.error(err?.error?.message ?? 'No se pudieron cargar los auxiliares.'),
    });
  }

  /** Usa el auxiliar en todas las líneas sin auxiliar de la cuenta; si no está asociado, primero lo asocia (cambia el plan: confirma). */
  useDefault(a: TransferBookAccountSummary, id: number, name: string, associated: boolean): void {
    const apply = () => this.data.defaultAuxiliary!(a.code, id);
    this._confirm.confirm({
      title: '¿Usar este auxiliar en las líneas sin auxiliar?',
      message: `«${name}» quedará en todas las líneas de la cuenta ${a.display} que no tienen auxiliar en esta sesión.${associated ? '' : ' Antes se asociará a la cuenta (cambio en el plan de la empresa).'}`,
      confirmText: 'Usar el auxiliar', tone: associated ? 'primary' : 'danger',
    }).subscribe((ok) => {
      if (!ok) return;
      this.busy.set(true);
      (associated ? apply() : this._api.associate(this.data.companyId, this.data.sessionId, a.code, id).pipe(switchMap(() => apply()))).subscribe({
        next: (list) => { this.busy.set(false); this.accounts.set(list); this.changed = true; this.pickerCode.set(null); this._notification.success('Auxiliar aplicado.'); },
        error: (err) => { this.busy.set(false); this._notification.error(err?.error?.message ?? 'No se pudo aplicar el auxiliar.'); },
      });
    });
  }

  associateClients(a: TransferBookAccountSummary): void {
    this._confirm.confirm({
      title: '¿Asociar los clientes del libro a la cuenta?',
      message: `Los clientes de los documentos de esta sesión que aún no están asociados a la cuenta ${a.display} quedarán asociados. Podrán usarse en esta y en futuras sesiones.`,
      warning: 'Es un cambio en el plan de la empresa: queda registrado.', confirmText: 'Asociar los clientes', tone: 'danger',
    }).subscribe((ok) => {
      if (!ok) return;
      this.busy.set(true);
      this.data.associateClients!(a.code).subscribe({
        next: (list) => { this.busy.set(false); this.accounts.set(list); this.changed = true; this._notification.success('Clientes asociados a la cuenta.'); },
        error: (err) => { this.busy.set(false); this._notification.error(err?.error?.message ?? 'No se pudieron asociar los clientes.'); },
      });
    });
  }

  associateProviders(a: TransferBookAccountSummary): void {
    this._confirm.confirm({
      title: '¿Asociar los proveedores del libro a la cuenta?',
      message: `Los proveedores de los documentos de esta sesión que aún no están asociados a la cuenta ${a.display} quedarán asociados. Podrán usarse en esta y en futuras sesiones.`,
      warning: 'Es un cambio en el plan de la empresa: queda registrado.', confirmText: 'Asociar los proveedores', tone: 'danger',
    }).subscribe((ok) => {
      if (!ok) return;
      this.busy.set(true);
      this.data.associateProviders!(a.code).subscribe({
        next: (list) => { this.busy.set(false); this.accounts.set(list); this.changed = true; this._notification.success('Proveedores asociados a la cuenta.'); },
        error: (err) => { this.busy.set(false); this._notification.error(err?.error?.message ?? 'No se pudieron asociar los proveedores.'); },
      });
    });
  }

  associateIssuers(a: TransferBookAccountSummary): void {
    this._confirm.confirm({
      title: '¿Asociar los emisores del libro a la cuenta?',
      message: `Los prestadores de los documentos de esta sesión que aún no están asociados a la cuenta ${a.display} quedarán asociados. Podrán usarse en esta y en futuras sesiones.`,
      warning: 'Es un cambio en el plan de la empresa: queda registrado.', confirmText: 'Asociar los emisores', tone: 'danger',
    }).subscribe((ok) => {
      if (!ok) return;
      this.busy.set(true);
      this.data.associateIssuers!(a.code).subscribe({
        next: (list) => { this.busy.set(false); this.accounts.set(list); this.changed = true; this._notification.success('Emisores asociados a la cuenta.'); },
        error: (err) => { this.busy.set(false); this._notification.error(err?.error?.message ?? 'No se pudieron asociar los emisores.'); },
      });
    });
  }

  close(): void {
    if (this.changed) this.data.onChanged();
    this.dialogRef.close();
  }
}
