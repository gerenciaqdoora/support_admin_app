import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { AccountAction, AccountReview, CodeSpace } from '@core/models/account-auxiliary-import.model';

const ACTION_LABELS: Record<AccountAction, string> = {
  continue: 'Continuar',
  match_by_name: 'Continuar cruzando por nombre',
  change_account: 'Cambiar la cuenta y continuar',
  cancel: 'Cancelar sesión',
};

const SPACE_LABELS: Record<CodeSpace, string> = {
  PROVEEDOR: 'Proveedores', CONSIGNATARIO: 'Consignatarios', EMPLEADO: 'Empleados', EMISOR: 'Emisores', GENERAL: 'Auxiliares generales de SIGAD',
};

const KIND_LABELS: Record<string, string> = { RUT: 'Con RUT o pasaporte', CONCEPT: 'De concepto (sin RUT)', NONE: 'Sin auxiliar' };

export interface AccountReviewDecision { action: AccountAction; codeSpace: CodeSpace; }

/** Paso intermedio de la importación de auxiliares por cuenta: Soporte revisa la cuenta del archivo y decide cómo seguir. */
@Component({
  selector: 'app-account-review-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="max-w-3xl mx-auto space-y-6" aria-labelledby="account-review-title">
      <header>
        <h2 id="account-review-title" class="text-sm font-black uppercase tracking-widest text-slate-900">Verificación de la cuenta</h2>
        <p class="mt-1 text-xs text-slate-600">Antes de revisar las filas, confirme cómo se asociarán los auxiliares a esta cuenta.</p>
      </header>

      <dl class="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-xs">
        <div>
          <dt class="text-[10px] font-black uppercase tracking-widest text-slate-500">Cuenta mayor del archivo</dt>
          <dd class="mt-1 font-bold text-slate-900"><span class="font-mono">{{ review().account.display_code }}</span> · {{ review().account.name }}</dd>
        </div>
        <div>
          <dt class="text-[10px] font-black uppercase tracking-widest text-slate-500">Cuenta maestra</dt>
          <dd class="mt-1 font-bold text-slate-900">{{ masterName() }}</dd>
        </div>
        <div>
          <dt class="text-[10px] font-black uppercase tracking-widest text-slate-500">Auxiliar que admite hoy la cuenta</dt>
          <dd class="mt-1 font-bold text-slate-900">{{ kindLabel(review().account_kind) }}</dd>
        </div>
        <div>
          <dt class="text-[10px] font-black uppercase tracking-widest text-slate-500">Auxiliar que trae el archivo</dt>
          <dd class="mt-1 font-bold text-slate-900">{{ kindLabel(review().file_kind) }}</dd>
        </div>
      </dl>

      <div role="status" class="rounded-2xl border px-4 py-3 text-xs font-semibold"
        [class.border-red-200]="review().blocked" [class.bg-red-50]="review().blocked" [class.text-red-800]="review().blocked"
        [class.border-amber-200]="!review().blocked && review().scenario !== 'ok'" [class.bg-amber-50]="!review().blocked && review().scenario !== 'ok'" [class.text-amber-900]="!review().blocked && review().scenario !== 'ok'"
        [class.border-emerald-200]="review().scenario === 'ok'" [class.bg-emerald-50]="review().scenario === 'ok'" [class.text-emerald-800]="review().scenario === 'ok'">
        {{ review().message }}
      </div>

      @if (!review().blocked) {
        <fieldset class="rounded-2xl border border-slate-200 bg-white p-5">
          <legend class="px-1 text-[10px] font-black uppercase tracking-widest text-slate-600">Espacio de códigos SIGAD del archivo</legend>
          <p class="text-xs text-slate-600">
            @if (review().code_space.proposed !== 'GENERAL') {
              Los códigos coinciden con <strong>{{ spaceLabel(review().code_space.proposed) }}</strong>
              ({{ proposedAgreeing() }} de {{ review().code_space.total }} filas confirmadas por documento o nombre).
            } @else {
              Los códigos no coinciden con proveedores, consignatarios, empleados ni emisores ya importados.
            }
          </p>
          <label for="code-space" class="mt-3 block text-xs font-bold text-slate-700">Guardar los códigos como</label>
          <select id="code-space" (change)="space.set(asSpace($event))"
            class="mt-1.5 h-11 w-full max-w-sm rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500">
            @for (s of spaces; track s) {
              <option [value]="s" [selected]="s === selectedSpace()">{{ spaceLabel(s) }}</option>
            }
          </select>
        </fieldset>
      }

      <div class="flex flex-wrap items-center gap-3">
        @for (a of review().actions; track a) {
          <button type="button" (click)="decide(a)" [disabled]="busy()"
            class="cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 px-5 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest focus-visible:outline-2 focus-visible:outline-blue-600"
            [class.bg-blue-600]="a !== 'cancel'" [class.text-white]="a !== 'cancel'"
            [class.border]="a === 'cancel'" [class.border-slate-300]="a === 'cancel'" [class.text-slate-800]="a === 'cancel'">
            {{ actionLabel(a) }}
          </button>
        }
      </div>
    </section>
  `,
})
export class AccountReviewStepComponent {
  readonly review = input.required<AccountReview>();
  readonly busy = input(false);
  readonly decided = output<AccountReviewDecision>();

  protected readonly spaces = Object.keys(SPACE_LABELS) as CodeSpace[];
  protected readonly space = signal<CodeSpace | null>(null);
  protected readonly selectedSpace = computed<CodeSpace>(() => this.space() ?? this.review().code_space.selected ?? this.review().code_space.proposed);
  protected readonly masterName = computed(() => this.review().master?.name ?? 'Sin cuenta maestra');
  protected readonly proposedAgreeing = computed(() => this.review().code_space.candidates.find((c) => c.type === this.review().code_space.proposed)?.agreeing ?? 0);

  protected actionLabel(a: AccountAction): string { return ACTION_LABELS[a]; }
  protected spaceLabel(s: CodeSpace): string { return SPACE_LABELS[s]; }
  protected kindLabel(k: string): string { return KIND_LABELS[k] ?? k; }
  protected asSpace(event: Event): CodeSpace { return (event.target as HTMLSelectElement).value as CodeSpace; }

  protected decide(action: AccountAction): void {
    this.decided.emit({ action, codeSpace: this.selectedSpace() });
  }
}
