import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal, computed, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { NotificationService } from '@core/services/notification.service';
import { ConfirmService } from '../../../shared/confirm-dialog/confirm.service';
import { ImportWizardService } from '../../../../app/core/services/import-wizard.service';
import { ImportStepAccount } from '../../../../app/core/models/import-wizard.model';

const STEP_CODE = 'account_auxiliaries';

/** Cuentas cuyo archivo ya se importó (o está en curso): evita adjuntar dos o tres veces el mismo archivo. */
@Component({
  selector: 'app-imported-accounts-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink],
  template: `
    @if (accounts().length) {
      <section class="bg-white rounded-2xl border border-slate-200 p-5" aria-label="Cuentas ya importadas">
        <p class="text-[10px] font-black uppercase tracking-widest text-slate-600">Cuentas ya importadas ({{ accounts().length }})</p>
        @if (duplicate(); as d) {
          <p class="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-800" role="alert">
            El archivo «{{ d.file_name }}» ya se cargó para la cuenta {{ d.code }} · {{ d.name }} ({{ d.imported }} importados).
          </p>
        }
        <ul class="mt-2 divide-y divide-slate-100">
          @for (a of accounts(); track a.node_type + a.account_id) {
            <li class="flex items-baseline justify-between gap-3 py-1.5 text-[11px] text-slate-700">
              <span class="min-w-0 truncate"><span class="font-mono font-bold">{{ a.code }}</span> · {{ a.name }}
                @if (a.file_name) { <span class="text-slate-400"> · {{ a.file_name }}</span> }
              </span>
              <span class="shrink-0 font-bold text-slate-600">{{ a.imported }} importados @if (a.last_at) { · {{ a.last_at | date: 'dd-MM-yyyy' }} }</span>
            </li>
          }
        </ul>
        <div class="mt-4 border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-3">
          @if (finished()) {
            <p class="text-[11px] font-bold text-emerald-700">Paso terminado: el siguiente ya está habilitado. Puede seguir importando otra cuenta si lo necesita.</p>
            <a [routerLink]="['/admin/imports', companyId()]"
              class="px-4 py-2 min-h-[40px] inline-flex items-center rounded-xl border border-slate-300 text-slate-700 text-[10px] font-black uppercase tracking-widest hover:bg-slate-50">Volver al asistente</a>
          } @else {
          <p class="text-[11px] text-slate-600">¿Ya importó todas las cuentas? Termine el paso para continuar con el siguiente.</p>
          <button type="button" (click)="finishStep()" [disabled]="busy()"
            class="cursor-pointer px-4 py-2 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-widest disabled:opacity-40 disabled:cursor-not-allowed">
            Terminar paso y continuar
          </button>
          }
        </div>
      </section>
    }
  `,
})
export class ImportedAccountsListComponent implements OnInit {
  private _wizard = inject(ImportWizardService);
  private _destroyRef = inject(DestroyRef);
  private _router = inject(Router);
  private _notification = inject(NotificationService);
  private _confirm = inject(ConfirmService);
  readonly busy = signal(false);
  /** El paso ya se marcó como terminado: no se ofrece cerrarlo otra vez. */
  readonly finished = signal(false);

  readonly companyId = input.required<number>();
  /** Archivo que Soporte eligió en la zona de carga, para avisar si ya se importó. */
  readonly selectedFileName = input<string | null>(null);
  readonly accounts = signal<ImportStepAccount[]>([]);

  readonly duplicate = computed(() => {
    const name = this.selectedFileName()?.trim().toLowerCase();

    return name ? this.accounts().find((a) => a.file_name?.trim().toLowerCase() === name) ?? null : null;
  });

  /** Cierre manual del paso repetible (el mismo del asistente). El servidor lo rechaza si hay sesiones abiertas o ninguna cuenta importada. */
  finishStep(): void {
    this._confirm.confirm({
      title: '¿Terminar «Auxiliares por cuenta»?',
      message: `Se darán por importadas las ${this.accounts().length} cuentas y se habilitará el siguiente paso. Puede reabrirlo después desde el asistente.`,
      confirmText: 'Terminar paso',
      tone: 'primary',
    }).subscribe((ok) => {
      if (!ok) return;
      this.busy.set(true);
      this._wizard.markFinished(this.companyId(), STEP_CODE).pipe(takeUntilDestroyed(this._destroyRef)).subscribe({
        next: () => { this._notification.success('Paso marcado como terminado.'); this._router.navigate(['/admin/imports', this.companyId()]); },
        error: (err) => { this.busy.set(false); this._notification.error(err?.error?.message ?? 'No se pudo terminar el paso.'); },
      });
    });
  }

  ngOnInit(): void {
    this._wizard.overview(this.companyId()).pipe(takeUntilDestroyed(this._destroyRef)).subscribe({
      next: (o) => {
        const step = o.steps.find((s) => s.code === STEP_CODE);
        this.accounts.set(step?.accounts ?? []);
        this.finished.set(step?.status === 'completed');
      },
      error: () => this.accounts.set([]),
    });
  }
}
