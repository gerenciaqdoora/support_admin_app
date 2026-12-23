import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NotApplicableReasonType } from '@core/models/import-wizard.model';
import { DialogHeaderComponent } from '../../puc-manager/dialogs/shared/header/header.component';
import { DialogFooterComponent } from '../../puc-manager/dialogs/shared/footer/footer.component';

export interface NotApplicableDialogData {
  /** Título del paso que se declara como no aplica. */
  stepTitle: string;
}

export interface NotApplicableDeclaration {
  reason_type: NotApplicableReasonType;
  reason: string;
}

export const REASON_MIN = 15;
export const REASON_MAX = 500;

/**
 * «No aplica» es una declaración de Soporte, no un atajo: la importación debe iniciarse y completarse. Aquí se confirma que no se realizó
 * o no se va a realizar, y por qué. Cierra con la declaración o sin valor si se cancela.
 */
@Component({
  selector: 'app-not-applicable-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, DialogHeaderComponent, DialogFooterComponent],
  template: `
    <div class="standard-dialog-container relative">
      <app-dialog-header [title]="'Declarar «' + data.stepTitle + '» como no aplica'" [showCloseButton]="true" (closeDialog)="dialogRef.close()"></app-dialog-header>

      <form [formGroup]="form" (ngSubmit)="confirm()" class="standard-dialog-content space-y-4 p-6">
        <p class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900" role="alert">
          Esta importación debería iniciarse y completarse. Al declararla como no aplica confirmas que no se realizó o no se va a realizar,
          y el paso «Auxiliares por cuenta» quedará habilitado sin estos auxiliares. Quedan registrados tu nombre y el motivo.
        </p>

        <fieldset>
          <legend class="text-[10px] font-black uppercase tracking-widest text-slate-500">¿Qué ocurrió?</legend>
          <label class="mt-2 flex cursor-pointer items-start gap-2 text-sm text-slate-800">
            <input type="radio" formControlName="reason_type" value="not_done" class="mt-1 focus-visible:outline-2 focus-visible:outline-blue-600" />
            <span><span class="font-bold">No se realizó:</span> se hará después (el asistente lo mostrará como pendiente de hacer).</span>
          </label>
          <label class="mt-2 flex cursor-pointer items-start gap-2 text-sm text-slate-800">
            <input type="radio" formControlName="reason_type" value="not_planned" class="mt-1 focus-visible:outline-2 focus-visible:outline-blue-600" />
            <span><span class="font-bold">No se va a realizar:</span> la empresa no tiene este tipo de auxiliares.</span>
          </label>
        </fieldset>

        <div>
          <label for="not-applicable-reason" class="block text-[10px] font-black uppercase tracking-widest text-slate-500">Motivo (obligatorio)</label>
          <textarea id="not-applicable-reason" formControlName="reason" rows="4" [attr.maxlength]="max"
            class="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
            placeholder="Explica por qué este paso no se realizó o no se va a realizar"></textarea>
          <p class="mt-1 text-[11px]" [class]="remaining() > 0 ? 'text-slate-500' : 'text-emerald-700'" role="status">
            @if (remaining() > 0) { Faltan {{ remaining() }} caracteres como mínimo. } @else { Motivo suficiente. }
          </p>
        </div>
      </form>

      <app-dialog-footer>
        <button type="button" (click)="dialogRef.close()" class="px-4 py-2 rounded-xl border font-bold">Volver</button>
        <button type="button" (click)="confirm()" [disabled]="form.invalid"
          class="px-4 py-2 rounded-xl bg-red-600 text-white font-bold disabled:cursor-not-allowed disabled:opacity-40">Declarar no aplica</button>
      </app-dialog-footer>
    </div>
  `,
})
export class NotApplicableDialogComponent {
  protected readonly data = inject<NotApplicableDialogData>(MAT_DIALOG_DATA);
  protected readonly dialogRef = inject<MatDialogRef<NotApplicableDialogComponent, NotApplicableDeclaration | undefined>>(MatDialogRef);
  protected readonly max = REASON_MAX;

  protected readonly form = new FormGroup({
    reason_type: new FormControl<NotApplicableReasonType | null>(null, Validators.required),
    reason: new FormControl('', [Validators.required, Validators.minLength(REASON_MIN), Validators.maxLength(REASON_MAX)]),
  });
  private readonly reason = toSignal(this.form.controls.reason.valueChanges, { initialValue: '' });
  protected readonly remaining = computed(() => Math.max(0, REASON_MIN - (this.reason() ?? '').trim().length));

  protected confirm(): void {
    const { reason_type, reason } = this.form.getRawValue();
    if (this.form.invalid || !reason_type || (reason ?? '').trim().length < REASON_MIN) return;

    this.dialogRef.close({ reason_type, reason: (reason ?? '').trim() });
  }
}
