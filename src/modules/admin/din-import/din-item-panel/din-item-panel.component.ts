import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { DIN_ISSUE_LABELS } from '@core/imports/sigad-din-v1';
import { DinCatalogPreview, DinImportItem } from '@core/models/din-import.model';
import { DinImportService } from '@core/services/din-import.service';
import { NotificationService } from '@core/services/notification.service';
import { statusLabel } from '../../consignee-import/consignee-import.utils';
import { DialogHeaderComponent } from '../../puc-manager/dialogs/shared/header/header.component';
import { DialogFooterComponent } from '../../puc-manager/dialogs/shared/footer/footer.component';
import { apiErrorMessage } from '../../consignee-import/consignee-import.utils';

export interface DinItemDialogData {
  companyId: number;
  sessionId: number;
  /** Una DIN de la sesión; `null` abre el resumen de catálogos de la sesión. */
  item: DinImportItem | null;
  api: DinImportService;
  /** Avisa a la vista de trabajo que la fila cambió (refresca contadores y tabla). */
  onChanged: () => void;
}

const ENGINE_TEXT: Record<string, string> = { ok: 'Cuadra', rounding: 'Redondeo', differs: 'Difiere', error: 'Sin cálculo' };

/**
 * Diálogo del paso 14 (DIN de SIGAD). Con `item`: errores, advertencias por verificar, cabecera, ítems y la comparación
 * con el motor de cálculo; la DIN no se edita, solo se verifica, se omite o se restaura. Sin `item`: catálogos de la sesión.
 */
@Component({
  selector: 'app-din-item-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogHeaderComponent, DialogFooterComponent],
  template: `
    <div class="standard-dialog-container relative">
      <app-dialog-header [title]="title()" [showCloseButton]="true" (closeDialog)="dialogRef.close()"></app-dialog-header>

      <div class="standard-dialog-content p-6 space-y-4">
        @if (item(); as din) {
          @if (din.errors.length || din.failure_message) {
            <section class="rounded-2xl border border-red-200 bg-red-50 px-4 py-3" role="alert" aria-label="Errores de la DIN">
              <h3 class="text-[10px] font-black uppercase tracking-widest text-red-700">No se puede importar</h3>
              <ul class="mt-2 space-y-1">
                @for (e of din.errors; track $index) {
                  <li class="text-xs font-semibold text-red-800 flex gap-2"><span aria-hidden="true">•</span>{{ e.message }}</li>
                }
                @if (din.failure_message) {
                  <li class="text-xs font-semibold text-red-800 flex gap-2"><span aria-hidden="true">•</span>{{ din.failure_message }}</li>
                }
              </ul>
            </section>
          }

          @for (w of din.warnings; track $index) {
            <section class="rounded-2xl border px-4 py-3 flex items-start justify-between gap-4"
              [class]="w.verified ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'" aria-label="Advertencia por confirmar">
              <div class="min-w-0">
                <p class="text-[10px] font-black uppercase tracking-widest" [class]="w.verified ? 'text-emerald-700' : 'text-amber-700'">
                  {{ w.verified ? 'Confirmado' : issueLabel(w.code) }}
                </p>
                <p class="mt-1 text-xs text-slate-800">{{ w.message }}</p>
              </div>
              @if (!w.verified) {
                <button type="button" (click)="verify(w.code)" [disabled]="busy() || din.status === 'imported'"
                  class="shrink-0 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40">
                  Verificar
                </button>
              }
            </section>
          }

          @if (din.infos.length) {
            <section class="rounded-2xl border border-blue-100 bg-blue-50/60 px-4 py-3" aria-label="Información de la DIN">
              <ul class="space-y-1">
                @for (i of din.infos; track $index) {
                  <li class="text-xs font-semibold text-blue-900 flex gap-2"><span aria-hidden="true">•</span>{{ i.message }}</li>
                }
              </ul>
            </section>
          }

          @if (din.result?.engine; as engine) {
            <section class="rounded-2xl border px-4 py-3" [class]="engine.status === 'ok' ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'" aria-label="Motor de cálculo">
              <h3 class="text-[10px] font-black uppercase tracking-widest" [class]="engine.status === 'ok' ? 'text-emerald-700' : 'text-amber-700'">
                Motor de cálculo · {{ engineText(engine.status) }}
              </h3>
              @if (engine.diffs.length) {
                <ul class="mt-2 space-y-1">
                  @for (d of engine.diffs; track $index) {
                    <li class="text-xs text-slate-800 flex gap-2"><span aria-hidden="true">•</span>{{ d }}</li>
                  }
                </ul>
              }
              <p class="mt-2 text-[11px] text-slate-600">Lo grabado son los montos de SIGAD; esta comparación es informativa.</p>
            </section>
          }

          <section aria-label="Cabecera de la DIN">
            <h3 class="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-3">Cabecera</h3>
            <dl class="grid grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
              @for (f of headerFields(); track f.label) {
                <div class="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
                  <dt class="text-[9px] font-black uppercase tracking-widest text-slate-400">{{ f.label }}</dt>
                  <dd class="font-bold text-slate-900 break-words">{{ f.value || '—' }}</dd>
                </div>
              }
            </dl>
          </section>

          <section aria-label="Ítems de la DIN">
            <h3 class="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-3">Ítems ({{ din.normalized.items.length }})</h3>
            @if (din.normalized.items.length) {
              <div class="overflow-x-auto rounded-2xl border border-slate-200">
                <table class="w-full text-xs">
                  <thead class="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th scope="col" class="px-3 py-2 text-left">N°</th>
                      <th scope="col" class="px-3 py-2 text-left">Partida</th>
                      <th scope="col" class="px-3 py-2 text-left">Descripción</th>
                      <th scope="col" class="px-3 py-2 text-right">FOB US$</th>
                      <th scope="col" class="px-3 py-2 text-right">CIF US$</th>
                      <th scope="col" class="px-3 py-2 text-right">Ad valorem</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    @for (it of din.normalized.items; track it.item_number) {
                      <tr>
                        <td class="px-3 py-2 font-mono">{{ it.item_number }}</td>
                        <td class="px-3 py-2 font-mono">{{ it.tariff_code }}</td>
                        <td class="px-3 py-2">{{ it.description_sna }}</td>
                        <td class="px-3 py-2 text-right font-mono">{{ usd(it.fob_value) }}</td>
                        <td class="px-3 py-2 text-right font-mono">{{ usd(it.cif_value) }}</td>
                        <td class="px-3 py-2 text-right font-mono">{{ usd(it.ad_valorem_amount) }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="text-xs text-slate-500">Sin ítems en el archivo de ítems.</p>
            }
          </section>
        } @else {
          <section aria-label="Catálogos de la sesión" aria-live="polite">
            <p class="text-xs text-slate-600 mb-3">Lo que la importación enlaza o crea en los catálogos de la empresa, contando cada nombre una vez.</p>
            @if (loading()) {
              <p class="text-xs text-slate-500">Cargando…</p>
            } @else if (catalogError(); as message) {
              <p class="text-xs font-semibold text-red-700" role="alert">{{ message }}</p>
            } @else if (!catalog().length) {
              <p class="text-xs text-slate-500">Sin catálogos que revisar.</p>
            } @else {
              <div class="overflow-x-auto rounded-2xl border border-slate-200">
                <table class="w-full text-xs">
                  <thead class="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th scope="col" class="px-3 py-2 text-left">Catálogo</th>
                      <th scope="col" class="px-3 py-2 text-right">Se enlazan</th>
                      <th scope="col" class="px-3 py-2 text-right">Se crean</th>
                      <th scope="col" class="px-3 py-2 text-right">Emisor igual al transportista</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    @for (c of catalog(); track c.role) {
                      <tr>
                        <td class="px-3 py-2 font-semibold">{{ c.label }}</td>
                        <td class="px-3 py-2 text-right font-mono">{{ c.link }}</td>
                        <td class="px-3 py-2 text-right font-mono">{{ c.create }}</td>
                        <td class="px-3 py-2 text-right font-mono">{{ c.same_as_carrier }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              @for (c of catalog(); track c.role) {
                @if (created(c).length) {
                  <div class="mt-4">
                    <h3 class="text-[10px] font-black uppercase tracking-widest text-slate-500">{{ c.label }}: se crean</h3>
                    <ul class="mt-1 flex flex-wrap gap-1.5">
                      @for (n of created(c); track n) {
                        <li class="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] text-slate-800">{{ n }}</li>
                      }
                    </ul>
                  </div>
                }
              }
            }
          </section>
        }
      </div>

      <app-dialog-footer>
        <button type="button" (click)="dialogRef.close()" class="cursor-pointer px-4 py-2 rounded-xl border font-bold">Cerrar</button>
        @if (item(); as din) {
          @if (din.status !== 'skipped') {
            <button type="button" (click)="skip()" [disabled]="busy() || din.status === 'imported'" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl border font-bold">Omitir</button>
          } @else {
            <button type="button" (click)="restore()" [disabled]="busy() || din.skip_reason === 'annulled'" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl border font-bold">Restaurar</button>
          }
        }
      </app-dialog-footer>
    </div>
  `,
})
export class DinItemPanelComponent implements OnInit {
  readonly dialogRef = inject<MatDialogRef<DinItemPanelComponent>>(MatDialogRef);
  protected readonly data = inject<DinItemDialogData>(MAT_DIALOG_DATA);
  private readonly _notification = inject(NotificationService);

  readonly item = signal<DinImportItem | null>(this.data.item);
  readonly busy = signal(false);
  readonly loading = signal(false);
  readonly catalog = signal<DinCatalogPreview[]>([]);
  readonly catalogError = signal<string | null>(null);

  readonly title = computed(() => {
    const din = this.item();
    if (!din) return 'Catálogos de la importación';
    const h = din.normalized.header;
    return `DIN ${h.dispatch_number ?? ''}-${h.check_digit ?? ''} · ${statusLabel(din.status)}`;
  });

  readonly headerFields = computed(() => {
    const n = this.item()?.normalized;
    if (!n) return [];
    const giro = n.accounts.find((a) => a.account_code === '191')?.amount_usd;
    return [
      { label: 'Despacho SIGAD', value: n.source.despacho },
      { label: 'Aceptación', value: n.source.fecha_aceptacion ?? '' },
      { label: 'Operación', value: n.header.operation_type_code },
      { label: 'Consignatario', value: n.identification.consignee_name },
      { label: 'Consignante', value: n.identification.consignor_name ?? '' },
      { label: 'FOB US$', value: this.usd(n.header.fob_value) },
      { label: 'CIF US$', value: this.usd(n.header.cif_value) },
      { label: 'Valor aduanero US$', value: this.usd(n.header.customs_value) },
      { label: 'Cuenta 191 US$', value: giro === undefined ? '' : this.usd(giro) },
    ];
  });

  ngOnInit(): void {
    if (this.item()) return;
    this.loading.set(true);
    this.data.api.catalogPreview(this.data.companyId, this.data.sessionId).subscribe({
      next: (rows) => { this.catalog.set(rows); this.loading.set(false); },
      error: (err) => { this.catalogError.set(apiErrorMessage(err, 'No se pudo cargar el resumen de catálogos.')); this.loading.set(false); },
    });
  }

  issueLabel(code: string): string { return DIN_ISSUE_LABELS[code] ?? code; }
  engineText(status: string): string { return ENGINE_TEXT[status] ?? status; }
  usd(value: number | undefined): string {
    return (value ?? 0).toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  created(c: DinCatalogPreview): string[] {
    return Object.entries(c.names).filter(([, action]) => action === 'create').map(([name]) => name);
  }

  verify(code: string): void {
    const din = this.item();
    if (din) this.run(this.data.api.verifyItem(this.data.companyId, din.id, [code]), 'Advertencia confirmada.', false);
  }
  skip(): void {
    const din = this.item();
    if (din) this.run(this.data.api.skipItem(this.data.companyId, din.id), 'DIN omitida.');
  }
  restore(): void {
    const din = this.item();
    if (din) this.run(this.data.api.restoreItem(this.data.companyId, din.id), 'DIN restaurada.');
  }

  /** Éxito: notifica, avisa a la vista y cierra (o refresca la fila). En error el diálogo queda abierto. */
  private run(obs: Observable<DinImportItem>, message: string, closeOnSuccess = true): void {
    this.busy.set(true);
    obs.subscribe({
      next: (updated) => {
        this.busy.set(false);
        this._notification.success(message);
        this.data.onChanged();
        if (closeOnSuccess) { this.dialogRef.close(); } else { this.item.set(updated); }
      },
      error: (err) => { this.busy.set(false); this._notification.error(apiErrorMessage(err, 'No se pudo actualizar la DIN.')); },
    });
  }
}
