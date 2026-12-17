import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, of, switchMap } from 'rxjs';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { AlternateCandidates, ImportResolution } from '@core/models/import-alternate.model';
import { ImportSessionApi } from '@core/services/import-session-api';
import { NotificationService } from '@core/services/notification.service';
import { sameAsAuxiliary, sameAsRow } from '@core/imports/alternate-codes';
import { DialogHeaderComponent } from '../puc-manager/dialogs/shared/header/header.component';
import { DialogFooterComponent } from '../puc-manager/dialogs/shared/footer/footer.component';

export interface AlternateTargetDialogData {
  companyId: number;
  itemId: number;
  api: ImportSessionApi<unknown, unknown>;
}

/** «Es la misma ficha que…»: elige una fila del archivo o una ficha existente del tipo de la cuenta. Devuelve la resolución elegida. */
@Component({
  selector: 'app-alternate-target-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogHeaderComponent, DialogFooterComponent],
  template: `
    <div class="flex flex-col max-h-[85vh]">
      <app-dialog-header title="Es la misma ficha que…" [showCloseButton]="true" (closeDialog)="dialogRef.close(null)"></app-dialog-header>
      <div class="p-6 space-y-4 overflow-auto">
        <p class="text-xs text-slate-600">
          El código de esta fila se agregará como código alternativo de la ficha que elija. No se crea ni se modifica ninguna ficha.
        </p>
        <label for="alt-search" class="block text-[11px] font-bold text-slate-700">Buscar por nombre, RUT o código</label>
        <input id="alt-search" type="text" autocomplete="off" (input)="search($any($event.target).value)"
          class="h-9 w-full rounded-lg border border-gray-300 px-3 text-xs" placeholder="Sin texto: se muestran las parecidas" />

        @if (loading()) { <p class="text-xs text-slate-500" role="status">Buscando…</p> }
        @if (candidates(); as c) {
          <section aria-labelledby="alt-rows">
            <h3 id="alt-rows" class="text-[11px] font-black uppercase tracking-wide text-slate-500">Filas del archivo</h3>
            @if (c.rows.length === 0) { <p class="text-xs text-slate-500">No hay filas que calcen.</p> }
            <ul class="divide-y divide-slate-100">
              @for (r of c.rows; track r.item_id) {
                <li class="flex items-center justify-between gap-3 py-1.5 text-xs">
                  <span>Fila {{ r.row_number }} · {{ r.name }} · código {{ r.code }}@if (r.rut) { · {{ r.rut }} }</span>
                  <button type="button" (click)="choose(row(r.item_id))" class="cursor-pointer px-3 py-1 rounded-lg border font-bold">Usar</button>
                </li>
              }
            </ul>
          </section>

          <section aria-labelledby="alt-aux">
            <h3 id="alt-aux" class="text-[11px] font-black uppercase tracking-wide text-slate-500">Fichas existentes</h3>
            @if (c.auxiliaries.length === 0) { <p class="text-xs text-slate-500">No hay fichas del tipo de la cuenta que calcen.</p> }
            <ul class="divide-y divide-slate-100">
              @for (a of c.auxiliaries; track a.id) {
                <li class="flex items-center justify-between gap-3 py-1.5 text-xs">
                  <span>
                    {{ a.name }}@if (a.rut) { · {{ a.rut }} }
                    @if (a.similar) { <span class="ml-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-bold">Nombre parecido</span> }
                    @if (a.codes.length) { <span class="ml-1 text-slate-500">Códigos: {{ a.codes.join(', ') }}</span> }
                  </span>
                  <button type="button" (click)="choose(auxiliary(a.id))" class="cursor-pointer px-3 py-1 rounded-lg border font-bold">Usar</button>
                </li>
              }
            </ul>
          </section>
        }
      </div>
      <app-dialog-footer>
        <button type="button" (click)="dialogRef.close(null)" class="cursor-pointer px-4 py-2 rounded-xl border font-bold">Cancelar</button>
      </app-dialog-footer>
    </div>
  `,
})
export class AlternateTargetDialogComponent {
  readonly dialogRef = inject<MatDialogRef<AlternateTargetDialogComponent, ImportResolution | null>>(MatDialogRef);
  private readonly data = inject<AlternateTargetDialogData>(MAT_DIALOG_DATA);
  private readonly _notification = inject(NotificationService);

  readonly candidates = signal<AlternateCandidates | null>(null);
  readonly loading = signal(false);
  readonly row = sameAsRow;
  readonly auxiliary = sameAsAuxiliary;

  /** La última búsqueda cancela a las anteriores: una respuesta vieja no debe pisar a la nueva. */
  private readonly _search = new Subject<string>();

  constructor() {
    this._search.pipe(
      debounceTime(250),
      switchMap((text) => this.data.api.alternateCandidates(this.data.companyId, this.data.itemId, text.trim()).pipe(
        catchError((err) => { this._notification.error(err?.error?.message ?? 'No se pudieron cargar las opciones.'); return of(null); }),
      )),
      takeUntilDestroyed(),
    ).subscribe((c) => { this.loading.set(false); if (c) this.candidates.set(c); });
    this.search('');
  }

  search(text: string): void {
    this.loading.set(true);
    this._search.next(text);
  }

  choose(resolution: ImportResolution): void {
    this.dialogRef.close(resolution);
  }
}
