import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { AccountAction, AccountReview, ForcedKind } from '@core/models/account-auxiliary-import.model';
import { detectedLabel, forceBlockLabel, kindPhrase } from '../account-auxiliary-import.utils';

const ACTION_LABELS: Record<AccountAction, string> = {
  continue: 'Continuar',
  match_by_name: 'Continuar cruzando por nombre',
  change_account: 'Cambiar la cuenta y continuar',
  cancel: 'Cancelar sesión',
};

const KIND_LABELS: Record<string, string> = { RUT: 'Con RUT o pasaporte', CONCEPT: 'De concepto (sin RUT)', NONE: 'Sin auxiliar' };

type KindChoice = 'detected' | ForcedKind;

export interface AccountReviewDecision { action: AccountAction; forceKind: ForcedKind | null; }

/** Paso intermedio de la importación de auxiliares por cuenta: Soporte revisa la cuenta del archivo y decide con qué tipo de auxiliar trabajará. */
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
          <dd class="mt-0.5 text-[11px] text-slate-600">{{ detected() }}</dd>
        </div>
      </dl>

      <div role="status" class="rounded-2xl border px-4 py-3 text-xs font-semibold"
        [class.border-red-200]="review().blocked" [class.bg-red-50]="review().blocked" [class.text-red-800]="review().blocked"
        [class.border-amber-200]="!review().blocked && review().scenario !== 'ok'" [class.bg-amber-50]="!review().blocked && review().scenario !== 'ok'" [class.text-amber-900]="!review().blocked && review().scenario !== 'ok'"
        [class.border-emerald-200]="review().scenario === 'ok'" [class.bg-emerald-50]="review().scenario === 'ok'" [class.text-emerald-800]="review().scenario === 'ok'">
        {{ review().message }}
      </div>

      @if (!review().blocked) {
        <fieldset class="rounded-2xl border border-slate-200 bg-white p-5" [attr.aria-describedby]="blockReason() ? 'force-reason' : null">
          <legend class="px-1 text-[10px] font-black uppercase tracking-widest text-slate-600">Tipo con que trabajará la cuenta</legend>
          <div class="mt-2 space-y-2">
            @for (opt of options(); track opt.value) {
              <label class="flex items-start gap-3 rounded-xl border px-3 py-2.5 text-xs"
                [class.border-blue-300]="choice() === opt.value" [class.bg-blue-50]="choice() === opt.value"
                [class.border-slate-200]="choice() !== opt.value" [class.opacity-60]="opt.disabled" [class.cursor-pointer]="!opt.disabled">
                <input type="radio" name="account-kind" class="mt-0.5" [value]="opt.value" [checked]="choice() === opt.value" [disabled]="opt.disabled" (change)="choice.set(opt.value)" />
                <span>
                  <span class="font-bold text-slate-900">{{ opt.label }}</span>
                  @if (opt.hint) { <span class="block text-[11px] text-slate-600">{{ opt.hint }}</span> }
                </span>
              </label>
            }
          </div>
          @if (blockReason(); as reason) {
            <p id="force-reason" class="mt-3 text-xs font-semibold text-slate-700">{{ reason }}</p>
          }
          @if (changeNotice(); as notice) {
            <p role="status" class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">{{ notice }}</p>
          }
          <p class="mt-3 text-xs text-slate-600">Los códigos SIGAD de este archivo quedarán asociados a esta cuenta.</p>
        </fieldset>
      }

      <div class="flex flex-wrap items-center gap-3">
        @for (a of buttons(); track a) {
          <button type="button" (click)="decide(a)" [disabled]="busy()"
            class="cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 px-5 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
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

  protected readonly choice = signal<KindChoice>('detected');
  protected readonly masterName = computed(() => this.review().master?.name ?? 'Sin cuenta maestra');
  protected readonly detected = computed(() => detectedLabel(this.review().detected));
  protected readonly blockReason = computed(() => (this.review().can_force ? null : forceBlockLabel(this.review().force_block_reason, this.review().associations)));
  protected readonly forcedKind = computed<ForcedKind | null>(() => (this.review().can_force && this.choice() !== 'detected' ? (this.choice() as ForcedKind) : null));

  /** Opciones del selector: las dos de tipo se deshabilitan cuando el servidor dice que no se puede forzar. */
  protected readonly options = computed(() => {
    const locked = !this.review().can_force;
    return [
      { value: 'detected' as KindChoice, label: `Detectado: ${KIND_LABELS[this.review().effective_kind] ?? ''}`, hint: 'Se mantiene el tipo que resulta de la cuenta, su maestra y el archivo.', disabled: false },
      { value: 'RUT' as KindChoice, label: KIND_LABELS['RUT'], hint: '', disabled: locked },
      { value: 'CONCEPT' as KindChoice, label: KIND_LABELS['CONCEPT'], hint: '', disabled: locked },
    ];
  });

  /** Aviso de lo que implica la elección; la cuenta solo cambia al ejecutar la importación. */
  protected readonly changeNotice = computed(() => {
    const forced = this.forcedKind();
    if (!forced) return null;
    const parts: string[] = [];
    if (forced !== this.review().account_kind) parts.push(`Al ejecutar, la cuenta cambiará a trabajar con auxiliar ${kindPhrase(forced)}.`);
    if (forced === 'CONCEPT' && this.review().detected.has_rut_column) parts.push('El RUT del archivo no se guardará: las filas se tratan por nombre.');
    if (forced === 'RUT' && !this.review().detected.has_rut_column) parts.push('El archivo no trae RUT: se cruzará por nombre con fichas que ya tienen RUT, o escriba el RUT fila a fila.');
    return parts.length ? parts.join(' ') : null;
  });

  /** Con el selector disponible, «Cambiar la cuenta» sobra; si se elige un tipo, la acción es continuar. */
  protected readonly buttons = computed<AccountAction[]>(() => {
    const r = this.review();
    if (r.blocked) return r.actions;
    if (this.forcedKind()) return ['continue', 'cancel'];
    return r.actions.filter((a) => !(a === 'change_account' && r.can_force));
  });

  protected actionLabel(a: AccountAction): string { return ACTION_LABELS[a]; }
  protected kindLabel(k: string): string { return KIND_LABELS[k] ?? k; }

  protected decide(action: AccountAction): void {
    this.decided.emit({ action, forceKind: action === 'cancel' ? null : this.forcedKind() });
  }
}
