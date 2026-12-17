import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { AccountAuxiliaryCandidate, AccountAuxiliaryItem, DocumentTypeCode, NormalizedAccountAuxiliary, PersonType, RowResolution } from '@core/models/account-auxiliary-import.model';
import { ImportSessionApi } from '@core/services/import-session-api';
import { NotificationService } from '@core/services/notification.service';
import { RutFormatPipe } from '@core/pipes/rut-format.pipe';
import { ImportResolution } from '@core/models/import-alternate.model';
import { statusLabel } from '../../consignee-import/consignee-import.utils';
import { candidateKindLabel, documentLabel, matchCriterionLabel } from '../account-auxiliary-import.utils';
import { DialogFooterComponent } from '../../puc-manager/dialogs/shared/footer/footer.component';
import { DialogHeaderComponent } from '../../puc-manager/dialogs/shared/header/header.component';
import { AlternateCodeSectionComponent } from '../../import-alternates/alternate-code-section.component';

export interface AccountAuxiliaryItemDialogData {
  companyId: number;
  sessionId: number;
  item: AccountAuxiliaryItem;
  api: ImportSessionApi<AccountAuxiliaryItem, NormalizedAccountAuxiliary>;
  /** Avisa a la vista de trabajo que la fila cambió (refresca contadores y tabla). */
  onChanged: () => void;
  /** Desembolsos y demás cuentas de concepto: el diálogo no muestra tipo de documento, RUT ni tipo de persona. */
  conceptOnly?: boolean;
}

/** Diálogo de una fila de auxiliares por cuenta: corregir código, nombre y documento (RUT o pasaporte), confirmar la creación de la ficha y resolver conflictos. */
@Component({
  selector: 'app-account-auxiliary-item-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RutFormatPipe, DialogHeaderComponent, DialogFooterComponent, AlternateCodeSectionComponent],
  template: `
    <div class="standard-dialog-container relative">
      <app-dialog-header [title]="'Fila ' + item().row_number + ' · ' + statusText()" [showCloseButton]="true" (closeDialog)="dialogRef.close()"></app-dialog-header>

      <div class="standard-dialog-content p-6 space-y-4">
        @if (item().errors.length || item().failure_message) {
          <section class="rounded-2xl border border-red-200 bg-red-50 px-4 py-3" role="alert" aria-label="Errores de la fila">
            <h3 class="text-[10px] font-black uppercase tracking-widest text-red-700">Corregir antes de importar</h3>
            <ul class="mt-2 space-y-1">
              @for (e of item().errors; track $index) { <li class="text-xs font-semibold text-red-800">• {{ e.message }}</li> }
              @if (item().failure_message) { <li class="text-xs font-semibold text-red-800">• {{ item().failure_message }}</li> }
            </ul>
          </section>
        }

        <app-alternate-code-section [companyId]="data.companyId" [item]="item()" [api]="_api" [disabled]="item().status === 'imported'"
          (resolve)="saveResolution($event)" />

        @if (candidates().length) {
          <section class="rounded-2xl border border-blue-200 bg-blue-50/60 px-4 py-3" aria-labelledby="cand-title">
            <h3 id="cand-title" class="text-[10px] font-black uppercase tracking-widest text-blue-800">Fichas existentes con este nombre</h3>
            <ul class="mt-2 space-y-2">
              @for (c of candidates(); track c.id) {
                <li class="rounded-xl bg-white border px-3 py-2" [class.border-blue-100]="c.fits_account" [class.border-red-200]="!c.fits_account">
                  <div class="flex items-center justify-between gap-3">
                    <span class="min-w-0 text-xs">
                      <span class="font-black uppercase tracking-wide text-[10px]" [class.text-blue-800]="c.fits_account" [class.text-red-800]="!c.fits_account">{{ kindText(c.kind) }}</span>
                      · @if (c.rut) { <span class="font-mono font-bold text-slate-900">{{ c.rut }}</span> · }
                      <span class="text-slate-700">{{ c.name }}</span>
                    </span>
                    @if (c.fits_account && c.kind === 'RUT' && !conceptOnly) {
                      <button type="button" (click)="useCandidate(c)" [disabled]="busy()"
                        class="shrink-0 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[10px] font-black uppercase tracking-widest cursor-pointer disabled:cursor-not-allowed disabled:opacity-40">Usar este RUT</button>
                    }
                  </div>
                  @if (!c.fits_account) {
                    <p class="mt-1 text-[11px] font-semibold text-red-800">No se puede asociar: la cuenta exige auxiliar {{ c.kind === 'RUT' ? 'de concepto (sin RUT)' : 'con RUT o pasaporte' }}.</p>
                  }
                </li>
              }
            </ul>
          </section>
        }

        @if (canCreateNew()) {
          <section class="rounded-2xl border border-slate-200 bg-white px-4 py-3 space-y-2" aria-label="Crear una ficha nueva">
            <p class="text-xs text-slate-800">Si no es ninguna de las fichas de arriba, cree una ficha nueva en el tipo que exige la cuenta{{ needsRutToCreate() ? ' (escriba antes el RUT o pasaporte en «A importar»)' : '' }}.</p>
            <button type="button" (click)="createNew()" [disabled]="busy() || (needsRutToCreate() && !hasDocumentInForm())"
              class="px-4 py-2 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest cursor-pointer disabled:cursor-not-allowed disabled:opacity-40">Crear ficha nueva en esta cuenta</button>
          </section>
        }

        @for (w of item().warnings; track $index) {
          @if (w.code === 'AUXILIARY_TO_CREATE') {
            <section class="rounded-2xl border px-4 py-3 space-y-2" aria-label="Crear ficha básica"
              [class.border-emerald-200]="w.verified" [class.bg-emerald-50]="w.verified" [class.border-amber-200]="!w.verified" [class.bg-amber-50]="!w.verified">
              <p class="text-[10px] font-black uppercase tracking-widest" [class.text-emerald-700]="w.verified" [class.text-amber-700]="!w.verified">
                {{ w.verified ? 'Creación confirmada' : 'El auxiliar no existe · confirme su creación' }}
              </p>
              <p class="text-xs text-slate-800">Se creará una <strong>ficha básica sin roles</strong> con: <span class="font-bold">{{ w.suggested }}</span>, y su código SIGAD asociado.</p>
              @if (!w.verified) {
                <button type="button" (click)="verify(w.code)" [disabled]="busy()"
                  class="px-4 py-2 rounded-xl bg-amber-600 text-white text-[10px] font-black uppercase tracking-widest cursor-pointer disabled:cursor-not-allowed disabled:opacity-40">Confirmar creación</button>
              }
            </section>
          } @else if (w.code === 'NAME_DIFFERS') {
            <section class="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 space-y-2" aria-label="Nombre distinto">
              <p class="text-[10px] font-black uppercase tracking-widest text-amber-700">{{ w.verified ? 'Nombre verificado' : 'El auxiliar existe con otro nombre · verifique' }}</p>
              <p class="text-xs text-slate-800">Existente: <strong>{{ w.original }}</strong> · Archivo: <strong>{{ w.suggested }}</strong></p>
              @if (!w.verified) {
                <button type="button" (click)="verify(w.code)" [disabled]="busy()"
                  class="px-4 py-2 rounded-xl bg-amber-600 text-white text-[10px] font-black uppercase tracking-widest cursor-pointer disabled:cursor-not-allowed disabled:opacity-40">Es el mismo auxiliar</button>
              }
            </section>
          } @else if (w.code === 'CONCEPT_EXISTS') {
            <section class="rounded-2xl border px-4 py-3 space-y-2" aria-label="Vincular a un auxiliar existente"
              [class.border-emerald-200]="w.verified" [class.bg-emerald-50]="w.verified" [class.border-amber-200]="!w.verified" [class.bg-amber-50]="!w.verified">
              <p class="text-[10px] font-black uppercase tracking-widest" [class.text-emerald-700]="w.verified" [class.text-amber-700]="!w.verified">
                {{ w.verified ? 'Vínculo confirmado' : 'Ya existe un auxiliar con este nombre · confirme el vínculo' }}
              </p>
              <p class="text-xs text-slate-800">Se vinculará, <strong>sin modificarlo</strong>, al auxiliar existente <span class="font-bold">{{ w.original }}</span> y se le agregará el código SIGAD de la fila.</p>
              @if (!w.verified) {
                <button type="button" (click)="verify(w.code)" [disabled]="busy()"
                  class="px-4 py-2 rounded-xl bg-amber-600 text-white text-[10px] font-black uppercase tracking-widest cursor-pointer disabled:cursor-not-allowed disabled:opacity-40">Es el mismo auxiliar</button>
              }
            </section>
          } @else if (w.code === 'HOMONYM_CREATED') {
            <section class="rounded-2xl border px-4 py-3 space-y-2" aria-label="Homónimo"
              [class.border-emerald-200]="w.verified" [class.bg-emerald-50]="w.verified" [class.border-amber-200]="!w.verified" [class.bg-amber-50]="!w.verified">
              <p class="text-[10px] font-black uppercase tracking-widest" [class.text-emerald-800]="w.verified" [class.text-amber-800]="!w.verified">
                {{ w.verified ? 'Homónimo confirmado' : 'Existe una ficha con el mismo nombre · confirme' }}
              </p>
              <p class="text-xs text-slate-800">Ya existe <strong>{{ w.original }}</strong> con RUT o pasaporte. Se creará además una ficha de concepto distinta, con su código SIGAD.</p>
              @if (!w.verified) {
                <button type="button" (click)="verify(w.code)" [disabled]="busy()"
                  class="px-4 py-2 rounded-xl bg-amber-600 text-white text-[10px] font-black uppercase tracking-widest cursor-pointer disabled:cursor-not-allowed disabled:opacity-40">Confirmar que es otra ficha</button>
              }
            </section>
          } @else if (w.code === 'BROKEN_CHARACTERS') {
            <section class="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 space-y-2" aria-label="Caracteres corregidos">
              <p class="text-[10px] font-black uppercase tracking-widest text-amber-700">{{ w.verified ? 'Corrección verificada' : w.needs_edit ? 'Caracteres sin deducir · corrija el texto' : 'Caracteres corregidos · verifique' }}</p>
              <p class="text-xs"><span class="font-mono line-through text-slate-500">{{ w.original }}</span> → <span class="font-mono font-bold text-slate-900">{{ w.suggested }}</span></p>
              @if (!w.verified && w.needs_edit) {
                <p class="text-[11px] text-amber-800">Uno o más caracteres (marcados con �) no se pudieron deducir: edite el nombre y guarde.</p>
              } @else if (!w.verified) {
                <button type="button" (click)="verify(w.code)" [disabled]="busy()"
                  class="px-4 py-2 rounded-xl bg-amber-600 text-white text-[10px] font-black uppercase tracking-widest cursor-pointer disabled:cursor-not-allowed disabled:opacity-40">Verificar</button>
              }
            </section>
          }
        }

        @if (item().infos.length) {
          <section class="rounded-2xl border border-blue-100 bg-blue-50/60 px-4 py-3" aria-label="Información de la fila">
            <ul class="space-y-1">@for (i of item().infos; track $index) { <li class="text-xs font-semibold text-blue-900">{{ i.message }}</li> }</ul>
          </section>
        }

        @if (item().normalized.matched; as m) {
          <section class="rounded-2xl border border-emerald-200 bg-emerald-50/60 px-4 py-3" aria-label="Ficha existente que se asociará">
            <h3 class="text-[10px] font-black uppercase tracking-widest text-emerald-700">Ficha existente que se asociará · {{ criterion(m.by) }}</h3>
            <dl class="mt-2 grid grid-cols-3 gap-4">
              <div><dt class="text-[10px] font-black uppercase tracking-wide text-slate-400">Tipo de documento</dt><dd class="text-xs font-bold text-slate-800">{{ docLabel(m.document_type) }}</dd></div>
              <div><dt class="text-[10px] font-black uppercase tracking-wide text-slate-400">{{ m.document_type === '04' ? 'Pasaporte' : 'RUT' }}</dt><dd class="text-xs font-bold font-mono text-slate-800">{{ m.rut ? (m.document_type === '04' ? m.rut : (m.rut | rutFormat)) : '—' }}</dd></div>
              <div><dt class="text-[10px] font-black uppercase tracking-wide text-slate-400">Nombre en el sistema</dt><dd class="text-xs font-bold text-slate-800 break-words">{{ m.name }}</dd></div>
            </dl>
          </section>
        }

        <div class="grid grid-cols-1 lg:grid-cols-5 gap-8">
          <section class="lg:col-span-2" aria-label="Datos originales del archivo">
            <h3 class="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-3">Original del archivo</h3>
            <dl class="rounded-2xl border border-slate-200 bg-slate-50/60 divide-y divide-slate-100">
              @for (key of originalKeys; track key) {
                <div class="px-4 py-2 flex items-baseline justify-between gap-4">
                  <dt class="text-[10px] font-black uppercase tracking-wide text-slate-400 shrink-0">{{ originalLabel(key) }}</dt>
                  <dd class="text-xs font-bold text-slate-800 text-right break-all">{{ item().original[key] || '—' }}</dd>
                </div>
              }
            </dl>
          </section>

          <form [formGroup]="form" class="lg:col-span-3 space-y-4">
            <h3 class="text-[10px] font-black uppercase tracking-widest text-slate-500">A importar</h3>
            <div class="grid grid-cols-3 gap-4">
              <div><label for="a-code" [class]="lbl">Código</label><input id="a-code" formControlName="code" [class]="field" autocomplete="off" /></div>
              <div class="col-span-2"><label for="a-name" [class]="lbl">Nombre</label><input id="a-name" formControlName="name" [class]="field" autocomplete="off" /></div>
            </div>
            @if (!conceptOnly) {
            <div class="grid grid-cols-3 gap-4">
              <div>
                <label for="a-doc-type" [class]="lbl">Tipo de documento</label>
                <select id="a-doc-type" formControlName="document_type" [class]="field">
                  <option value="">Sin documento</option><option value="03">RUT</option><option value="04">Pasaporte</option>
                </select>
              </div>
              <div>
                <label for="a-rut" [class]="lbl">RUT o pasaporte</label>
                <input id="a-rut" formControlName="rut" [class]="field" autocomplete="off" placeholder="12345678-9" />
              </div>
              <div>
                <label for="a-person" [class]="lbl">Tipo de persona</label>
                <select id="a-person" formControlName="person_type" [class]="field">
                  <option value="">Automático</option><option value="natural">Natural</option><option value="juridica">Jurídica</option>
                </select>
              </div>
            </div>
            }
          </form>
        </div>
      </div>

      <app-dialog-footer>
        <button type="button" (click)="dialogRef.close()" class="cursor-pointer px-4 py-2 rounded-xl border font-bold">Cerrar</button>
        @if (item().status !== 'skipped') {
          <button type="button" (click)="skip()" [disabled]="busy() || item().status === 'imported'" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl border font-bold">Omitir</button>
        } @else {
          <button type="button" (click)="restore()" [disabled]="busy()" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl border font-bold">Restaurar</button>
        }
        <button type="button" (click)="save()" [disabled]="busy() || item().status === 'imported'" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl bg-blue-600 text-white font-bold">Guardar</button>
      </app-dialog-footer>
    </div>
  `,
})
export class AccountAuxiliaryItemPanelComponent {
  readonly dialogRef = inject<MatDialogRef<AccountAuxiliaryItemPanelComponent>>(MatDialogRef);
  protected readonly data = inject<AccountAuxiliaryItemDialogData>(MAT_DIALOG_DATA);

  readonly item = signal<AccountAuxiliaryItem>(this.data.item);
  readonly busy = signal(false);

  protected readonly _api = this.data.api;
  private readonly _notification = inject(NotificationService);
  private readonly _fb = inject(FormBuilder);

  readonly lbl = 'block mb-1.5 text-xs font-bold text-gray-700';
  readonly field = 'h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 text-sm text-gray-900 shadow-sm outline-none transition-all focus:border-primary-500 focus:ring-1 focus:ring-primary-500';
  readonly conceptOnly = this.data.conceptOnly === true;
  readonly originalKeys = this.conceptOnly ? ['code', 'name'] : ['code', 'name', 'rut'];
  readonly form = this._fb.group({ code: [''], name: [''], document_type: [''], rut: [''], person_type: [''] });

  constructor() {
    // El padre reemplaza la fila tras guardar: se reconstruye el formulario con la fila vigente.
    effect(() => {
      const n = this.item().normalized;
      untracked(() => this.form.reset({ code: n.code ?? '', name: n.name ?? '', document_type: n.document_type ?? '', rut: n.rut ?? '', person_type: n.person_type ?? '' }));
    });
  }

  statusText(): string { return statusLabel(this.item().status); }
  docLabel = documentLabel;
  criterion = matchCriterionLabel;
  originalLabel(key: string): string { return key === 'code' ? 'Código' : key === 'name' ? 'Descripción' : 'Rut'; }

  /** Fichas existentes que calzan por nombre, entregadas por el servidor junto al error de la fila. */
  candidates(): AccountAuxiliaryCandidate[] {
    return this.item().errors.find((e) => e.candidates?.length)?.candidates ?? [];
  }

  kindText = candidateKindLabel;

  /** Errores que Soporte puede resolver creando una ficha nueva en el tipo de la cuenta. */
  private static readonly CREATABLE = ['NAME_EXISTS_WITH_RUT', 'AUXILIARY_NOT_FOUND'];

  canCreateNew(): boolean { return !this.conceptOnly && this.item().errors.some((e) => AccountAuxiliaryItemPanelComponent.CREATABLE.includes(e.code)); }

  /** En una cuenta con RUT la ficha nueva necesita el documento; en una de concepto solo el nombre. */
  needsRutToCreate(): boolean { return this.item().errors.some((e) => e.code === 'AUXILIARY_NOT_FOUND'); }

  hasDocumentInForm(): boolean { return !!this.form.getRawValue().rut?.trim(); }

  /** Ficha con RUT que encaja con la cuenta: se aplica su documento a la fila y el servidor la resuelve por documento. */
  useCandidate(c: AccountAuxiliaryCandidate): void {
    this.form.patchValue({ rut: c.rut, document_type: this.form.getRawValue().document_type || '03' });
    this.persist('RUT de la ficha existente aplicado.', false);
  }

  createNew(): void { this.persist('Se creará una ficha nueva.', false, { type: 'create_new' }); }

  /** Marca o quita «misma ficha» (código alternativo): se guarda la fila con esa resolución y el servidor la evalúa. */
  saveResolution(resolution: ImportResolution | null): void {
    const raw = this.form.getRawValue();
    const normalized: NormalizedAccountAuxiliary = {
      code: raw.code?.trim() || null, name: raw.name?.trim() || null, rut: raw.rut?.trim() || null,
      document_type: (raw.document_type || null) as DocumentTypeCode | null, person_type: (raw.person_type || null) as PersonType | null,
      ...(resolution ? { resolution } : {}),
    };
    this.run(this._api.updateItem(this.data.companyId, this.item().id, normalized),
      resolution ? 'Marcada como código alternativo.' : 'Se quitó el código alternativo.', false);
  }

  verify(code: string): void { this.run(this._api.verifyItem(this.data.companyId, this.item().id, [code]), 'Confirmado.', false); }
  save(): void { this.persist('Fila guardada.'); }
  skip(): void { this.run(this._api.skipItem(this.data.companyId, this.item().id), 'Fila omitida.'); }
  restore(): void { this.run(this._api.restoreItem(this.data.companyId, this.item().id), 'Fila restaurada.'); }

  /**
   * Cada guardado reenvía la resolución vigente de la fila: el servidor solo conserva la que llega en el mismo guardado, y sin ella
   * "Guardar" borraba la ficha nueva ya confirmada y el error volvía. Si el usuario cambió código, nombre o documento, el servidor
   * la descarta solo porque su huella ya no calza.
   */
  private persist(message: string, closeOnSuccess = true, resolution?: RowResolution): void {
    resolution ??= this.item().normalized.resolution ?? undefined;
    const raw = this.form.getRawValue();
    const normalized: NormalizedAccountAuxiliary = {
      code: raw.code?.trim() || null, name: raw.name?.trim() || null, rut: raw.rut?.trim() || null,
      document_type: (raw.document_type || null) as DocumentTypeCode | null, person_type: (raw.person_type || null) as PersonType | null,
      ...(resolution ? { resolution } : {}),
    };
    this.run(this._api.updateItem(this.data.companyId, this.item().id, normalized), message, closeOnSuccess);
  }

  /** Éxito: avisa con la notificación del portal y cierra el diálogo (salvo que se pida seguir editando). En error se mantiene abierto. */
  private run(obs: Observable<AccountAuxiliaryItem>, message: string, closeOnSuccess = true): void {
    this.busy.set(true);
    obs.subscribe({
      next: (updated) => {
        this.busy.set(false);
        this._notification.success(message);
        this.data.onChanged();
        if (closeOnSuccess) { this.dialogRef.close(); } else { this.item.set(updated); }
      },
      error: (err) => { this.busy.set(false); this._notification.error(err?.error?.message ?? 'No se pudo guardar la fila.'); },
    });
  }
}
