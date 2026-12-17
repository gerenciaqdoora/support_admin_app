import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { AlternateHint, AlternateTargetInfo, ImportResolution } from '@core/models/import-alternate.model';
import { ImportSessionApi } from '@core/services/import-session-api';
import { alternateHintOf, alternateInfoOf, isAlternate, sameAsAuxiliary, sameAsRow } from '@core/imports/alternate-codes';
import { AlternateTargetDialogComponent } from './alternate-target-dialog.component';

/** Lo mínimo que la sección necesita de una fila de cualquiera de las importaciones de auxiliares. */
export interface AlternateItem {
  id: number;
  status: string;
  normalized: { resolution?: ImportResolution | null } | null;
  errors: { code: string; alternate?: AlternateHint }[];
  infos: { code: string; target?: AlternateTargetInfo }[];
}

/**
 * «Misma ficha»: muestra si la fila es un código alternativo y deja marcarla (destino propuesto o elegido a mano) o quitarlo.
 * No guarda: emite la resolución y el diálogo de la fila la persiste con su propio guardado.
 */
@Component({
  selector: 'app-alternate-code-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (target(); as t) {
      <section class="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs" aria-label="Código alternativo">
        <p class="font-semibold text-emerald-900">
          Código alternativo de {{ t.name }}. Al ejecutar solo se agrega el código a esa ficha; no se crea ni se modifica ninguna ficha.
        </p>
        @if (!disabled()) {
          <button type="button" (click)="resolve.emit(null)" class="mt-2 cursor-pointer px-3 py-1 rounded-lg border font-bold">Quitar</button>
        }
      </section>
    } @else if (pending()) {
      <section class="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs" aria-label="Código alternativo">
        <p class="font-semibold text-amber-900">Marcada como código alternativo: se evalúa al guardar.</p>
      </section>
    } @else if (!disabled() && (hint() || allowFree())) {
      <section class="rounded-2xl border border-slate-200 px-4 py-3 text-xs space-y-2" aria-label="Misma ficha">
        <p class="text-slate-600">
          Si SIGAD creó esta ficha más de una vez, el código de la fila se agrega como alternativo de la misma ficha.
        </p>
        <div class="flex flex-wrap gap-2">
          @if (hint(); as h) {
            <button type="button" (click)="useHint(h)" class="cursor-pointer px-3 py-1.5 rounded-lg bg-slate-800 text-white font-bold">
              Es la misma ficha: agregar como código alternativo
            </button>
          }
          @if (allowFree()) {
            <button type="button" (click)="openPicker()" class="cursor-pointer px-3 py-1.5 rounded-lg border font-bold">Es la misma ficha que…</button>
          }
        </div>
      </section>
    }
  `,
})
export class AlternateCodeSectionComponent {
  readonly companyId = input.required<number>();
  readonly item = input.required<AlternateItem>();
  readonly api = input.required<ImportSessionApi<unknown, unknown>>();
  readonly disabled = input(false);
  /** Conceptos y filas con RUT: además del destino propuesto, buscar cualquier fila o ficha. */
  readonly allowFree = input(true);
  readonly resolve = output<ImportResolution | null>();

  private readonly _dialog = inject(MatDialog);

  readonly target = computed(() => alternateInfoOf(this.item().infos));
  readonly pending = computed(() => !this.target() && isAlternate(this.item().normalized));
  readonly hint = computed(() => alternateHintOf(this.item().errors));

  useHint(h: AlternateHint): void {
    if (h.item_id) this.resolve.emit(sameAsRow(h.item_id));
    else if (h.auxiliary_id) this.resolve.emit(sameAsAuxiliary(h.auxiliary_id));
  }

  openPicker(): void {
    this._dialog.open<AlternateTargetDialogComponent, unknown, ImportResolution | null>(AlternateTargetDialogComponent, {
      panelClass: 'dialog-panel', width: '760px', maxWidth: '96vw',
      data: { companyId: this.companyId(), itemId: this.item().id, api: this.api() },
    }).afterClosed().subscribe((r) => { if (r) this.resolve.emit(r); });
  }
}
