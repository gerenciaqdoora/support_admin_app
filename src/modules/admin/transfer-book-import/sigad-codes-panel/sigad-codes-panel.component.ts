import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, debounceTime, of, switchMap } from 'rxjs';
import { Pagination } from '@core/models/consignee-import.model';
import { AuxiliaryOption, RememberCodeResult, SigadCodeRow } from '@core/models/transfer-book-import.model';
import { NotificationService } from '@core/services/notification.service';
import { TransferBookImportService } from '@core/services/transfer-book-import.service';
import { ConfirmService } from '@shared/confirm-dialog/confirm.service';
import { DialogFooterComponent } from '../../puc-manager/dialogs/shared/footer/footer.component';
import { DialogHeaderComponent } from '../../puc-manager/dialogs/shared/header/header.component';

export interface SigadCodesPanelData {
  companyId: number;
  sessionId: number;
  api: TransferBookImportService;
  /** Avisa a la vista de trabajo que las filas cambiaron (refresca contadores y tabla). */
  onChanged: () => void;
}

const SOURCE_LABEL: Record<string, string> = { rut: 'por RUT', name: 'por nombre', similar: 'nombre parecido' };

/**
 * Códigos SIGAD del libro que la cuenta no conoce: se resuelven una vez por (cuenta, código) y quedan guardados para los
 * libros y meses siguientes. La otra pestaña lista los recordados en esta sesión, que se pueden olvidar.
 */
@Component({
  selector: 'app-sigad-codes-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogHeaderComponent, DialogFooterComponent],
  template: `
    <div class="flex flex-col max-h-[88vh]">
      <app-dialog-header title="Códigos SIGAD del libro" [showCloseButton]="true" (closeDialog)="dialogRef.close()"></app-dialog-header>
      <div class="p-6 space-y-4 overflow-auto">
        <div role="tablist" class="flex gap-2">
          <button type="button" role="tab" [attr.aria-selected]="status() === 'unknown'" (click)="setStatus('unknown')"
            class="cursor-pointer px-3 py-1.5 rounded-lg border text-xs font-bold" [class.bg-slate-800]="status() === 'unknown'" [class.text-white]="status() === 'unknown'">
            Códigos por resolver @if (status() === 'unknown' && pagination()) { ({{ pagination()!.length }}) }
          </button>
          <button type="button" role="tab" [attr.aria-selected]="status() === 'remembered'" (click)="setStatus('remembered')"
            class="cursor-pointer px-3 py-1.5 rounded-lg border text-xs font-bold" [class.bg-slate-800]="status() === 'remembered'" [class.text-white]="status() === 'remembered'">
            Recordados en esta sesión
          </button>
        </div>

        @if (loading()) {
          <p class="text-xs text-slate-500" role="status">Cargando…</p>
        } @else if (error()) {
          <p class="text-xs text-red-700" role="alert">{{ error() }}</p>
        } @else if (rows().length === 0) {
          <p class="text-xs text-slate-500">
            {{ status() === 'unknown' ? 'Todos los códigos del archivo ya están resueltos.' : 'No se ha recordado ningún código en esta sesión.' }}
          </p>
        } @else {
          <table class="w-full text-xs">
            <thead>
              <tr class="text-left text-[10px] uppercase text-slate-500">
                <th scope="col" class="py-1">Cuenta</th>
                <th scope="col">Código</th>
                <th scope="col">Nombre en el archivo</th>
                @if (status() === 'unknown') { <th scope="col">Líneas</th><th scope="col">Sugerencia</th> } @else { <th scope="col">Ficha</th> }
                <th scope="col"><span class="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              @for (r of rows(); track r.account_code + '|' + r.analysis_code) {
                <tr class="border-t border-slate-100 align-top">
                  <td class="py-2 pr-2">{{ r.display }}</td>
                  <td class="py-2 pr-2 font-mono">{{ r.analysis_code }}</td>
                  <td class="py-2 pr-2">{{ r.analysis_name || '—' }}</td>
                  @if (status() === 'unknown') {
                    <td class="py-2 pr-2">{{ r.lines }}</td>
                    <td class="py-2 pr-2">
                      @if (r.suggestion; as s) { {{ s.name }} <span class="text-slate-500">({{ sourceLabel(s.source) }})</span> } @else { — }
                    </td>
                    <td class="py-2 text-right space-x-1">
                      @if (r.suggestion; as s) {
                        <button type="button" (click)="remember(r, s.auxiliary_id, s.associated)" [disabled]="busy()" class="cursor-pointer px-2 py-1 rounded-lg bg-slate-800 text-white font-bold disabled:opacity-40">Recordar</button>
                      }
                      <button type="button" (click)="openPicker(r)" [disabled]="busy()" class="cursor-pointer px-2 py-1 rounded-lg border font-bold disabled:opacity-40">Elegir otra</button>
                    </td>
                  } @else {
                    <td class="py-2 pr-2">{{ r.auxiliary_name }}</td>
                    <td class="py-2 text-right">
                      <button type="button" (click)="forget(r)" [disabled]="busy()" class="cursor-pointer px-2 py-1 rounded-lg border border-red-300 text-red-700 font-bold disabled:opacity-40">Olvidar</button>
                    </td>
                  }
                </tr>
                @if (picker() === r) {
                  <tr>
                    <td colspan="6" class="pb-3">
                      <label class="block text-[11px] font-bold text-slate-700" [for]="'pick-' + r.account_code + '-' + r.analysis_code">Buscar ficha</label>
                      <input [id]="'pick-' + r.account_code + '-' + r.analysis_code" type="text" autocomplete="off" (input)="searchOptions(r, $any($event.target).value)"
                        class="h-9 w-full rounded-lg border border-gray-300 px-3 text-xs" />
                      @if (options().length === 0) { <p class="text-[11px] text-slate-500 py-1" role="status">No hay fichas del tipo que exige la cuenta con ese nombre.</p> }
                      <ul class="max-h-40 overflow-auto divide-y divide-slate-100">
                        @for (o of options(); track o.id) {
                          <li class="flex items-center justify-between py-1">
                            <span>{{ o.name }}
                              <span class="text-[10px] font-bold" [class.text-emerald-700]="o.associated" [class.text-amber-700]="!o.associated">{{ o.associated ? 'Asociada a la cuenta' : 'Se asociará a la cuenta' }}</span>
                            </span>
                            <button type="button" (click)="remember(r, o.id, o.associated)" [disabled]="busy()" class="cursor-pointer px-2 py-1 rounded-lg border font-bold disabled:opacity-40">Usar</button>
                          </li>
                        }
                      </ul>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
          @if ((pagination()?.lastPage ?? 0) > 0) {
            <div class="flex items-center justify-end gap-2 text-xs">
              <button type="button" (click)="goTo(page() - 1)" [disabled]="page() === 0" class="cursor-pointer px-2 py-1 rounded border disabled:opacity-40">Anterior</button>
              <span>Página {{ page() + 1 }} de {{ (pagination()?.lastPage ?? 0) + 1 }}</span>
              <button type="button" (click)="goTo(page() + 1)" [disabled]="page() >= (pagination()?.lastPage ?? 0)" class="cursor-pointer px-2 py-1 rounded border disabled:opacity-40">Siguiente</button>
            </div>
          }
        }
      </div>
      <app-dialog-footer>
        <button type="button" (click)="dialogRef.close()" class="cursor-pointer px-4 py-2 rounded-xl border font-bold">Cerrar</button>
      </app-dialog-footer>
    </div>
  `,
})
export class SigadCodesPanelComponent {
  readonly dialogRef = inject<MatDialogRef<SigadCodesPanelComponent>>(MatDialogRef);
  private readonly data = inject<SigadCodesPanelData>(MAT_DIALOG_DATA);
  private readonly _notification = inject(NotificationService);
  private readonly _confirm = inject(ConfirmService);

  readonly status = signal<'unknown' | 'remembered'>('unknown');
  readonly rows = signal<SigadCodeRow[]>([]);
  readonly pagination = signal<Pagination | null>(null);
  readonly page = signal(0);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly picker = signal<SigadCodeRow | null>(null);
  readonly options = signal<AuxiliaryOption[]>([]);

  /** Búsquedas de ficha: se espera a que termine de teclear y la última cancela a las anteriores (si no, una respuesta vieja pisa a la nueva). */
  private readonly _search = new Subject<{ row: SigadCodeRow; text: string }>();

  constructor() {
    this.load();
    this._search.pipe(
      debounceTime(250),
      switchMap(({ row, text }) => this.data.api.auxiliaryOptions(this.data.companyId, this.data.sessionId, row.account_code, text.trim()).pipe(
        catchError((err) => { this._notification.error(err?.error?.message ?? 'No se pudieron cargar las fichas.'); return of([] as AuxiliaryOption[]); }),
      )),
      takeUntilDestroyed(),
    ).subscribe((list) => this.options.set(list));
  }

  sourceLabel(source: string): string { return SOURCE_LABEL[source] ?? source; }

  setStatus(status: 'unknown' | 'remembered'): void {
    this.status.set(status);
    this.page.set(0);
    this.picker.set(null);
    this.load();
  }

  goTo(page: number): void {
    this.page.set(page);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.data.api.sigadCodes(this.data.companyId, this.data.sessionId, { status: this.status(), page: this.page(), size: 20 }).subscribe({
      next: (r) => { this.rows.set(r.records); this.pagination.set(r.pagination); this.loading.set(false); },
      error: (err) => { this.loading.set(false); this.error.set(err?.error?.message ?? 'No se pudieron cargar los códigos.'); },
    });
  }

  openPicker(r: SigadCodeRow): void {
    this.picker.set(r);
    this.searchOptions(r, '');
  }

  searchOptions(r: SigadCodeRow, text: string): void {
    this._search.next({ row: r, text });
  }

  /** Recordar: si la ficha no está asociada a la cuenta, se confirma y se asocia primero (cambio en el plan de la empresa). */
  remember(r: SigadCodeRow, auxiliaryId: number, associated: boolean): void {
    const remember$ = this.data.api.rememberCode(this.data.companyId, this.data.sessionId, r.account_code, r.analysis_code, auxiliaryId);
    const flow$: Observable<RememberCodeResult | null> = associated ? remember$ : this._confirm.confirm({
      title: '¿Asociar la ficha a la cuenta y recordar el código?',
      message: `La ficha quedará asociada a la cuenta ${r.display} y el código ${r.analysis_code} se resolverá como suyo en este y en los próximos libros.`,
      warning: 'Es un cambio en el plan de la empresa: queda registrado.', confirmText: 'Asociar y recordar', tone: 'danger',
    }).pipe(switchMap((ok) => ok
      ? this.data.api.associate(this.data.companyId, this.data.sessionId, r.account_code, auxiliaryId).pipe(switchMap(() => remember$))
      : of(null)));

    this.busy.set(true);
    flow$.subscribe({
      next: (res) => {
        this.busy.set(false);
        if (!res) return;
        this._notification.success(`Código recordado: ${res.lines_resolved} líneas resueltas.`);
        this.picker.set(null);
        this.load();
        this.data.onChanged();
      },
      error: (err) => { this.busy.set(false); this._notification.error(err?.error?.message ?? 'No se pudo recordar el código.'); },
    });
  }

  forget(r: SigadCodeRow): void {
    this._confirm.confirm({
      title: '¿Olvidar este código?',
      message: `Las líneas con el código ${r.analysis_code} en la cuenta ${r.display} vuelven a quedar sin auxiliar en esta sesión. Los comprobantes ya importados no cambian.`,
      confirmText: 'Olvidar', tone: 'danger',
    }).subscribe((ok) => {
      if (!ok) return;
      this.busy.set(true);
      this.data.api.forgetCode(this.data.companyId, this.data.sessionId, r.account_code, r.analysis_code).subscribe({
        next: () => { this.busy.set(false); this._notification.success('Código olvidado.'); this.load(); this.data.onChanged(); },
        error: (err) => { this.busy.set(false); this._notification.error(err?.error?.message ?? 'No se pudo olvidar el código.'); },
      });
    });
  }
}
