import { ConfirmService } from '../../shared/confirm-dialog/confirm.service';
import { ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, concatMap, filter, finalize, from, interval, of, switchMap, takeWhile, tap, toArray } from 'rxjs';
import { reimportText } from '@core/imports/reimport';
import { ImportKind } from '@core/imports/import-kind';
import { proposedPeriod } from '@core/imports/sigad-libro-v1';
import { NotificationService } from '@core/services/notification.service';
import { QdooraAlertService } from '@core/components/alert/alert.service';
import { ConsigneeImportSession, ParsedSigadFile } from '@core/models/consignee-import.model';
import { ExtraMasterAccount, ImportRequirementsBase } from '@core/services/import-session-api';
import { MasterAccountSummary } from '@core/models/supplier-import.model';
import { AccountWarning, accountWarning } from './account-warning';
import { MatDialog } from '@angular/material/dialog';
import { MasterAccountAssignDialogComponent, MasterAccountAssignData } from './master-account-bar/master-account-assign-dialog.component';
import { MasterAccountBarComponent } from './master-account-bar/master-account-bar.component';
import { RcvDefaultsPanelComponent } from '../supplier-import/rcv-defaults/rcv-defaults-panel.component';
import { SharedAlertComponent } from '@shared/alert/alert.component';
import { FileDropzoneComponent } from '@shared/file-dropzone/file-dropzone.component';
import { ConsigneeImportRouteData } from './consignee-import.resolver';
import { POLL_MS, RunBase, chunkRows, cancelDiscardMessage, closeDiscardMessage, finalizeRemainingText, retryFailedMessage, reviewAlertText, totalOpen } from './consignee-import.utils';
import { ImportWorkComponent } from './import-work/import-work.component';
import { ImportedAccountsListComponent } from '../account-auxiliary-import/imported-accounts-list/imported-accounts-list.component';
import { ImportHistoryComponent } from './import-history/import-history.component';
import { ImportProgressPanelComponent } from './import-progress/import-progress-panel.component';
import { AccountReviewDecision, AccountReviewStepComponent } from '../account-auxiliary-import/account-review-step/account-review-step.component';

type Stage = 'blocked' | 'upload' | 'uploading' | 'verify' | 'work' | 'processing' | 'paused' | 'closed';

/** Ejecución en curso o recién terminada: base para el avance y marcas de tiempo (null = sin ejecución). */
interface RunState { base: RunBase; startedAt: number; finishedAt: number | null; }

/** Pantalla de una importación masiva desde SIGAD (ADMIN_ROLE): su `ImportKind` viene en los datos de la ruta. */
@Component({
  selector: 'app-consignee-import',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AccountReviewStepComponent, ImportWorkComponent, ImportHistoryComponent, SharedAlertComponent, FileDropzoneComponent, MasterAccountBarComponent, ImportProgressPanelComponent, RcvDefaultsPanelComponent, ImportedAccountsListComponent],
  host: { class: 'block h-full overflow-hidden' },
  template: `
    <div class="h-full flex flex-col bg-[#f8fafc] text-slate-800 overflow-hidden font-sans">
      <div class="bg-white border-b border-slate-200 px-8 py-3 flex justify-between items-center shrink-0 z-50 shadow-sm relative">
        <div class="flex items-center gap-5">
          <a [routerLink]="['/admin/imports', companyId]" aria-label="Volver al asistente de importaciones" class="cursor-pointer w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 border border-slate-100 hover:bg-slate-100">‹</a>
          <div class="relative">
            <div class="w-1.5 h-10 bg-blue-600 rounded-full"></div>
            <div class="absolute inset-0 bg-blue-600 blur-lg opacity-20"></div>
          </div>
          <div>
            <h1 class="text-xl font-black text-slate-900 tracking-tight uppercase leading-none">{{ kind.title }}</h1>
            <p class="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mt-2">Empresa #{{ companyId }} · {{ kind.formatLabel }}@if (session()?.period; as period) { · Mes {{ period }} }</p>
          </div>
        </div>
        @if (session(); as s) {
          <div class="flex items-center gap-3 text-xs">
            @if (s.status !== 'aborted') {
            <div class="flex items-center gap-3 pl-3 pr-2 py-1.5 rounded-xl border border-slate-200 bg-slate-50 max-w-sm">
              <span aria-hidden="true" class="w-8 h-8 shrink-0 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-black">XLS</span>
              <div class="min-w-0">
                <p class="font-bold text-slate-800 truncate" [title]="s.file_name">{{ s.file_name }}</p>
                <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">Cargado por {{ s.user_name }}</p>
              </div>
              <button type="button" (click)="download('original')" [disabled]="!s.has_backup.original"
                [attr.aria-label]="'Descargar archivo original ' + s.file_name" title="Descargar archivo original"
                class="cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 w-8 h-8 shrink-0 rounded-lg border border-slate-200 bg-white text-slate-500 flex items-center justify-center hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 focus-visible:outline-2 focus-visible:outline-blue-600">
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4"><path d="M10 3a1 1 0 0 1 1 1v6.586l1.793-1.793a1 1 0 1 1 1.414 1.414l-3.5 3.5a1 1 0 0 1-1.414 0l-3.5-3.5a1 1 0 1 1 1.414-1.414L9 10.586V4a1 1 0 0 1 1-1Z"/><path d="M4 14a1 1 0 0 1 1 1v1h10v-1a1 1 0 1 1 2 0v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1a1 1 0 0 1 1-1Z"/></svg>
              </button>
            </div>
            }
            @if (stage() === 'work') {
              @if ((s.counts.failed ?? 0) > 0) {
                <button (click)="retryFailed()" [disabled]="busy()" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 font-black uppercase disabled:opacity-40">
                  Reintentar fallidas ({{ s.counts.failed }})
                </button>
              }
              @for (action of kind.headerActions ?? []; track action.label) {
                <button type="button" (click)="openHeaderAction(action)" [disabled]="busy()" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 font-black uppercase disabled:opacity-40">{{ action.label }}</button>
              }
              <button (click)="execute()" [disabled]="!(s.counts.ready ?? 0) || busy() || !!warning()" [attr.title]="warning() ? 'Resuelva la diferencia de cuenta maestra para ejecutar' : null" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl bg-blue-600 text-white font-black uppercase disabled:opacity-40">
                Ejecutar ({{ s.counts.ready ?? 0 }})
              </button>
              <button (click)="finalize()" [disabled]="busy()" title="Pausa la sesión: las filas sin importar quedan guardadas para retomarlas"
                class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 font-black uppercase disabled:opacity-40">
                Finalizar sesión
              </button>
              @if (s.can_cancel) {
                <button (click)="abort()" [disabled]="busy()" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl border border-slate-200 font-black uppercase">Cancelar sesión</button>
              }
            }
          </div>
        }
      </div>

      @if (kind.masterAccountLabel && (stage() === 'work' || stage() === 'upload' || stage() === 'blocked')) {
        <app-master-account-bar [label]="kind.masterName ?? ''" [master]="master()" [check]="session()?.account_check" [warning]="stage() === 'work' ? warning() : null"
          [busy]="busy()" [assignable]="!!kind.masterAccountAssign && canAssignMaster()" (reassign)="reassignMaster()" (assign)="assignMaster()" />
      }

      @for (extra of kind.extraMasterAccounts ?? []; track extra.categoryCode) {
        @if (extraAccount(extra.categoryCode); as acc) {
          @if (stage() === 'work' || stage() === 'upload') {
            <app-master-account-bar [label]="acc.label" [master]="acc.account" [assignable]="acc.assignable" [busy]="busy()" [blocking]="false"
              [warning]="extraWarning(acc)" [ok]="acc.tax_linked === true" [statusLabel]="acc.tax_linked === null ? null : (acc.tax_linked ? 'Asociada a IVA GENERAL' : 'Sin asociar a IVA GENERAL')"
              [note]="acc.account ? null : extra.missingNote" (assign)="assignExtra(extra, acc)" (reassign)="linkExtra(extra, acc)" />
          }
        }
      }

      @if (kind.rcvDefaultsOperation; as rcvOperation) {
        @if (stage() === 'work' || stage() === 'upload' || stage() === 'closed') {
          <app-rcv-defaults-panel [companyId]="companyId" [operation]="rcvOperation" />
        }
      }

      @if (busyLabel(); as label) {
        <div class="fixed inset-0 z-50 flex items-center justify-center bg-white/70 backdrop-blur-sm" role="status" aria-live="polite">
          <div class="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-lg">
            <span class="h-6 w-6 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" aria-hidden="true"></span>
            <p class="text-sm font-black uppercase tracking-wide text-slate-800">{{ label }}</p>
          </div>
        </div>
      }

      @if (stage() === 'work' || stage() === 'paused') {
        <app-shared-alert [name]="alertName" class="block px-8 pt-4 shrink-0 empty:hidden"></app-shared-alert>
        @if (stage() === 'paused') {
          <section class="px-8 pt-4 shrink-0 space-y-3" aria-label="Sesión finalizada">
            <div class="bg-white rounded-2xl border p-5 text-sm" [class]="session()?.review_due ? 'border-red-300' : 'border-amber-200'" role="status">
              <p class="font-black uppercase" [class]="session()?.review_due ? 'text-red-800' : 'text-amber-800'">Sesión finalizada · {{ session()?.pending_rows ?? 0 }} filas por retomar</p>
              @if (reviewText(); as text) {
                <p class="mt-1 font-bold text-red-800">{{ text }}</p>
              }
              <p class="mt-1 text-slate-700">Importadas: {{ session()?.imported_total ?? 0 }}. Reanude la sesión para trabajar las filas; no se pueden adjuntar archivos nuevos.</p>
              <div class="mt-3 flex flex-wrap gap-2">
                <button type="button" (click)="resumePaused()" [disabled]="busy()" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl bg-blue-600 text-white font-black uppercase disabled:opacity-40">Reanudar sesión</button>
                @if (session()?.can_close) {
                  <button type="button" (click)="closeDefinitively()" [disabled]="busy()" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl border border-red-300 text-red-800 font-black uppercase disabled:opacity-40">Cerrar definitivamente</button>
                }
                @if (session()?.can_cancel) {
                  <button type="button" (click)="abort()" [disabled]="busy()" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl border border-slate-200 font-black uppercase">Cancelar sesión</button>
                }
                @if (kind.accountReviewStep || kind.periodStep) {
                  <button type="button" (click)="startOver()" class="cursor-pointer px-4 py-2 rounded-xl border border-slate-300 font-black uppercase">{{ kind.periodStep ? 'Importar otro mes' : 'Importar otra cuenta' }}</button>
                }
              </div>
            </div>
            <div role="tablist" aria-label="Contenido de la sesión finalizada" class="flex gap-2">
              <button type="button" role="tab" [attr.aria-selected]="pausedTab() === 'rows'" (click)="pausedTab.set('rows')"
                class="cursor-pointer px-3 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest focus-visible:outline-2 focus-visible:outline-blue-600"
                [class]="pausedTab() === 'rows' ? 'bg-blue-600 text-white border-blue-500' : 'bg-white text-slate-600 border-slate-300'">Filas por retomar</button>
              <button type="button" role="tab" [attr.aria-selected]="pausedTab() === 'history'" (click)="pausedTab.set('history')"
                class="cursor-pointer px-3 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest focus-visible:outline-2 focus-visible:outline-blue-600"
                [class]="pausedTab() === 'history' ? 'bg-blue-600 text-white border-blue-500' : 'bg-white text-slate-600 border-slate-300'">Historial y respaldos</button>
            </div>
          </section>
        }
        @if (stage() === 'work' || pausedTab() === 'rows') {
          <app-import-work class="flex-1 min-h-0" [companyId]="companyId" [session]="session()!" [readOnly]="stage() === 'paused'" (changed)="refreshSession()" />
        } @else {
          <div class="flex-1 overflow-auto p-8">
            <app-import-history class="block max-w-5xl mx-auto" [companyId]="companyId" [session]="session()!" />
          </div>
        }
      } @else {
      <div class="flex-1 overflow-auto p-8">
        <app-shared-alert [name]="alertName" class="mb-6 block"></app-shared-alert>

        @switch (stage()) {
          @case ('blocked') {
            <p class="text-sm text-slate-500">Resuelva los requisitos indicados arriba para habilitar la importación.</p>
          }
          @case ('upload') {
            <div class="max-w-2xl mx-auto space-y-4">
              <app-file-dropzone
                [title]="kind.uploadTitle"
                [accept]="kind.uploadAccept"
                [templateText]="kind.templateLinkText"
                [fileName]="file?.name ?? null"
                [errors]="formatErrors()"
                (fileSelected)="read($event)"
                (template)="downloadExample()" />
              @if (kind.companionFile; as companionKind) {
                <app-file-dropzone
                  [title]="companionKind.title"
                  [accept]="companionKind.accept"
                  [hint]="companionKind.hint"
                  [fileName]="companion?.name ?? null"
                  (fileSelected)="readCompanion($event)" />
              }
              @if (kind.showImportedAccounts) {
                <app-imported-accounts-list [companyId]="companyId" [selectedFileName]="file?.name ?? null" />
              }
              @if (parsed(); as p) {
                <div class="text-sm bg-slate-50 rounded-xl p-4">
                  {{ p.rows.length }} {{ kind.periodStep ? (kind.memberLabelPlural ?? 'comprobantes') + ' detectados' : 'filas detectadas' }}@if (p.inactive) { · {{ p.inactive }} inactivas }
                  @if (kind.periodStep) {
                    <label class="ml-4 inline-flex items-center gap-2">
                      <span class="font-bold">{{ kind.periodAnyMonth ? 'Periodo tributario' : 'Mes del libro' }}</span>
                      <input type="month" class="border rounded-lg px-2 py-1" [value]="period()" (input)="period.set($any($event.target).value)" aria-describedby="period-help" />
                    </label>
                    <p id="period-help" class="mt-2" [class.text-red-700]="periodError()">{{ periodError() ?? (kind.periodAnyMonth ? periodCountsText() : 'Una sesión por mes: todos los comprobantes deben tener fecha en ese mes.') }}</p>
                  }
                  @if (p.companionNote) {
                    <p class="mt-2 text-slate-600" role="status">{{ p.companionNote }}</p>
                  }
                  <button (click)="createSession(false)" [disabled]="busy() || (kind.periodStep && (!period() || !!periodError()))" class="ml-4 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 px-4 py-2 rounded-xl bg-blue-600 text-white font-black uppercase">Crear sesión</button>
                </div>
              }
              @if (confirmReplace()) {
                <div class="text-sm bg-amber-50 border border-amber-200 rounded-xl p-4 space-x-3">
                  <span>Hay una sesión con filas trabajadas.</span>
                  <button (click)="resume()" class="cursor-pointer disabled:cursor-not-allowed px-3 py-1 rounded-lg border font-bold">Retomar</button>
                  <button (click)="createSession(true)" class="cursor-pointer disabled:cursor-not-allowed px-3 py-1 rounded-lg bg-red-600 text-white font-bold">Descartar y empezar de nuevo</button>
                </div>
              }
            </div>
          }
          @case ('uploading') {
            <div class="max-w-2xl mx-auto flex flex-col items-center gap-4 rounded-2xl border border-slate-200 bg-white p-10 text-center" role="status" aria-live="polite">
              <span class="h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" aria-hidden="true"></span>
              <p class="text-sm font-black uppercase tracking-wide text-slate-800">
                @if (sent() === 0) { Creando la sesión… } @else { Enviando filas {{ sent() }} de {{ parsed()?.rows?.length }}… }
              </p>
              <div class="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-100">
                <div class="h-full rounded-full bg-blue-600 transition-all duration-300" [style.width.%]="progress()"></div>
              </div>
            </div>
          }
          @case ('verify') {
            @if (session()?.account_review; as review) {
              <app-account-review-step [review]="review" [busy]="busy()" (decided)="confirmAccountReview($event)" />
            }
          }
          @case ('processing') {
            @if (run(); as r) {
              <app-import-progress-panel [counts]="session()?.counts ?? {}" [base]="r.base" [startedAt]="r.startedAt"
                [finishedAt]="r.finishedAt" [phase]="r.finishedAt ? 'done' : 'running'"
                [pluralLabel]="kind.memberLabelPlural ?? 'filas'" (continued)="run.set(null)"></app-import-progress-panel>
            }
          }
          @case ('closed') {
            <div class="max-w-xl mx-auto bg-white rounded-2xl border p-8 space-y-3 text-sm">
              <p class="font-black uppercase">Sesión cerrada ({{ session()?.status }})</p>
              @if (session()?.status === 'aborted') {
                <p>Se eliminaron los archivos y filas de esta sesión.</p>
              } @else {
                <p>Importadas: {{ session()?.counts?.imported ?? 0 }} · Omitidas: {{ session()?.counts?.skipped ?? 0 }}</p>
                @if (session()?.reimport) { <p class="text-amber-800 font-bold">{{ reimportNote() }}</p> }
                <button (click)="download('original')" [disabled]="!session()?.has_backup?.original" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl border font-bold disabled:opacity-40">Descargar archivo original</button>
                <button (click)="download('snapshot')" [disabled]="!session()?.has_backup?.snapshot" class="ml-2 cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl border font-bold disabled:opacity-40">Descargar registro de la sesión</button>
              }
              @if (session()?.status === 'aborted' || kind.accountReviewStep || kind.periodStep || session()?.reimport) {
                <button (click)="startOver()" class="ml-2 px-4 py-2 rounded-xl bg-blue-600 text-white font-bold">Nueva importación</button>
              }
            </div>
            @if (session()?.has_imports) {
              <app-import-history class="block max-w-5xl mx-auto mt-6" [companyId]="companyId" [session]="session()!" />
            }
          }
        }
      </div>
      }
    </div>
  `,
})
export class ConsigneeImportComponent implements OnDestroy {
  private _route = inject(ActivatedRoute);
  /** Qué importación es (consignatarios, proveedores…): textos, API, lector de archivo y alerta. */
  readonly kind = this._route.snapshot.data['kind'] as ImportKind;
  private _api = inject(this.kind.api);
  private _parser = inject(this.kind.parser);
  private _notification = inject(NotificationService);
  private _confirm = inject(ConfirmService);
  private _alert = inject(QdooraAlertService);
  private _destroyRef = inject(DestroyRef);
  private _dialog = inject(MatDialog);

  private readonly data = this._route.snapshot.data['importData'] as ConsigneeImportRouteData;
  readonly companyId = this.data.companyId;
  readonly alertName = this.kind.alertName;

  /** Requisitos de la empresa: cambian al asignar la cuenta maestra desde esta pantalla. */
  readonly requirements = signal<ImportRequirementsBase>(this.data.requirements);
  readonly session = signal<ConsigneeImportSession | null>(this.data.session);
  readonly parsed = signal<ParsedSigadFile | null>(null);
  /** Lectura del archivo principal sin el complementario: se vuelve a enriquecer si cambia el complementario. */
  private baseParsed: ParsedSigadFile | null = null;
  /** Archivo complementario opcional (libro de compras oficial). Solo se lee en el navegador. */
  companion: File | null = null;
  /** Mes (AAAA-MM) que Soporte elige para el libro; solo importaciones con `periodStep`. */
  readonly period = signal('');
  readonly periodError = computed(() => {
    const p = this.parsed();
    const chosen = this.period();
    if (!this.kind.periodStep || this.kind.periodAnyMonth || !p || !chosen) return null;
    const months = p.periods ?? [];

    return months.length === 1 && months[0] === chosen
      ? null
      : `El archivo trae comprobantes de ${months.join(', ') || 'otro mes'}: elija el mes que corresponde o corrija el archivo.`;
  });
  /** Libro de ventas: documentos por mes de su fecha, para que Soporte confirme el periodo propuesto. */
  readonly periodCountsText = computed(() => {
    const counts = this.parsed()?.periodCounts ?? {};
    const parts = Object.keys(counts).sort().map((month) => `${month}: ${counts[month]}`);

    return `Documentos por mes de su fecha: ${parts.join(' · ') || '—'}. Todas las ventas quedan en el periodo elegido y conservan su fecha.`;
  });
  readonly formatErrors = signal<string[]>([]);
  readonly confirmReplace = signal(false);
  /** Pestaña de la sesión finalizada: sus filas por retomar o el historial de respaldos. */
  readonly pausedTab = signal<'rows' | 'history'>('rows');
  /** Alerta cuando la sesión pausada superó el plazo de revisión (no se borra nada sola). */
  readonly reviewText = computed(() => {
    const s = this.session();

    return s?.review_due ? reviewAlertText(s.inactive_days ?? 0) : null;
  });
  readonly busy = signal(false);
  /** Ejecución en curso (o terminada y aún sin «Continuar»): mantiene la etapa `processing` y alimenta el panel. */
  readonly run = signal<RunState | null>(null);
  /** Texto del loader a pantalla completa mientras corre una acción corta (p. ej. cancelar). */
  readonly busyLabel = signal<string | null>(null);
  readonly sent = signal(0);
  readonly progress = computed(() => {
    const total = this.parsed()?.rows.length ?? 0;
    return total ? Math.min(100, Math.round((this.sent() / total) * 100)) : 0;
  });
  readonly uploading = signal(false);
  protected file: File | null = null;

  /** Cuenta maestra vigente: la de la sesión si existe; antes de subir el archivo, la de los requisitos. */
  readonly master = computed<MasterAccountSummary | null>(() => {
    const fromSession = this.session()?.account_check?.master;
    if (fromSession !== undefined) return fromSession;
    return this.requirements().role_account ?? null;
  });
  /** Aviso cuando la cuenta maestra no calza con la cuenta mayor del archivo (solo importaciones que lo declaran). */
  readonly warning = computed(() => (this.kind.masterAccountLabel ? accountWarning(this.session()?.account_check, this.kind.masterName ?? '') : null));

  readonly stage = computed<Stage>(() => {
    if (!this.requirements().ready) return 'blocked';
    if (this.uploading()) return 'uploading';
    if (this.run()) return 'processing';
    const s = this.session();
    if (!s) return 'upload';
    if (s.status === 'processing') return 'processing';
    if (s.status === 'paused') return 'paused';
    if (['completed', 'aborted', 'error'].includes(s.status)) return 'closed';
    if (this.kind.accountReviewStep && s.account_review && !s.account_review.decision.confirmed) return 'verify';
    return 'work';
  });

  constructor() {
    this.syncBlockersAlert();
    if (this.session()?.status === 'processing') {
      // Retomada tras recargar: no se conoce lo cerrado antes de esta ejecución, el avance parte de lo ya contado.
      this.run.set({ base: { imported: 0, failed: 0 }, startedAt: Date.now(), finishedAt: null });
      this.poll();
    }
  }

  ngOnDestroy(): void {
    this._alert.clearAlert(this.alertName);
  }

  async read(file: File): Promise<void> {
    this.file = file;
    this.parsed.set(null);
    const result = await this._parser.parse(file);
    this.formatErrors.set(result.errors);
    this.baseParsed = result.errors.length ? null : result;
    if (!result.errors.length) {
      await this.applyCompanion();
      if (this.kind.periodStep) this.period.set(this.kind.periodAnyMonth ? proposedPeriod(result.periodCounts ?? {}) : (result.periods?.length === 1 ? result.periods[0] : ''));
    }
  }

  async readCompanion(file: File): Promise<void> {
    this.companion = file;
    await this.applyCompanion();
  }

  /** Enriquece la lectura con el archivo complementario (o sin él); sin `companionFile` deja la lectura tal cual. */
  private async applyCompanion(): Promise<void> {
    const base = this.baseParsed;
    if (!base) return;
    const read = this.kind.companionFile && this._parser.withCompanion ? await this._parser.withCompanion(base, this.companion) : base;
    // Los errores de la lectura combinada (p. ej. falta el archivo complementario obligatorio) bloquean la sesión.
    this.formatErrors.set(read.errors);
    this.parsed.set(read.errors.length ? null : read);
  }

  downloadExample(): void {
    const url = URL.createObjectURL(this._parser.buildTemplateFile());
    const a = document.createElement('a');
    a.href = url;
    a.download = this.kind.templateFileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  createSession(replace: boolean): void {
    const read = this.parsed();
    if (!read || !this.file || this.busy()) return;
    const parsed = this.kind.periodStep ? { ...read, period: this.period() } : read;
    // Loader inmediato: la creación (subida del original a S3) tarda y evita clics repetidos.
    this.busy.set(true);
    this.uploading.set(true);
    this.sent.set(0);
    this.confirmReplace.set(false);
    this._api.createSession(this.companyId, this.file, parsed, replace).pipe(
      switchMap((session) => {
        return from(chunkRows(parsed.rows, this.kind.batchSize)).pipe(
          concatMap((chunk) => this._api.addItems(this.companyId, session.id, chunk).pipe(
            tap(() => this.sent.update((n) => n + chunk.length)),
          )),
          toArray(),
          switchMap(() => this._api.activeSession(this.companyId)),
        );
      }),
      finalize(() => { this.busy.set(false); this.uploading.set(false); }),
      takeUntilDestroyed(this._destroyRef),
    ).subscribe({
      next: (session) => { this.session.set(session); this._notification.success('Filas cargadas. Revise y corrija antes de ejecutar.'); },
      error: (err) => {
        const message: string = err?.error?.message ?? 'No se pudo crear la sesión de importación.';
        // Solo una sesión abierta con filas trabajadas ofrece reemplazarla; si ya hay una finalizada o con importaciones, se retoma esa.
        if (err?.status === 409 && !replace && message.includes('filas trabajadas')) { this.confirmReplace.set(true); return; }
        this._notification.error(message);
        if (err?.status === 409) this.refreshSession();
      },
    });
  }

  resume(): void {
    this.confirmReplace.set(false);
    this.refreshSession();
  }

  refreshSession(): void {
    const current = this.session();
    const load = current ? this._api.session(this.companyId, current.id) : this._api.activeSession(this.companyId);
    load.pipe(takeUntilDestroyed(this._destroyRef)).subscribe((s) => { if (s) this.session.set(s); });
  }

  /** Salida definitiva de una pausada que ya importó filas: descarta lo pendiente (queda en el respaldo). */
  closeDefinitively(): void {
    const s = this.session();
    if (!s) return;
    this._confirm.confirm({
      title: '¿Cerrar definitivamente la sesión?',
      message: closeDiscardMessage(s.counts),
      warning: 'Acción irreversible: la sesión no se podrá reanudar.',
      confirmText: 'Cerrar definitivamente',
      tone: 'danger',
    }).subscribe((ok) => {
      if (!ok) return;
      this.busy.set(true);
      this._api.closeDefinitively(this.companyId, s.id).pipe(finalize(() => this.busy.set(false))).subscribe({
        next: (closed) => { this.session.set(closed); this._notification.success('Sesión cerrada definitivamente.'); },
        error: (err) => this._notification.error(err?.error?.message ?? 'No se pudo cerrar la sesión.'),
      });
    });
  }

  /** Reanuda una sesión finalizada para trabajar sus filas pendientes y omitidas (no admite archivos nuevos). */
  resumePaused(): void {
    const s = this.session();
    if (!s) return;
    this.busy.set(true);
    this._api.resume(this.companyId, s.id).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: (resumed) => { this.session.set(resumed); this._notification.success('Sesión reanudada. Se volvieron a evaluar las filas pendientes.'); },
      error: (err) => this._notification.error(err?.error?.message ?? 'No se pudo reanudar la sesión.'),
    });
  }

  /** Finaliza la sesión: pausa reanudable si quedan filas sin importar (se conservan), completada si todo se importó. */
  finalize(): void {
    const s = this.session();
    if (!s) return;
    const remaining = finalizeRemainingText(s.counts);
    this._confirm.confirm({
      title: '¿Finalizar la sesión?',
      message: remaining
        ? `Quedarán ${remaining} para retomar después. Lo importado se mantiene y el paso se da por resuelto.`
        : `Se completará la sesión con ${s.counts.imported ?? 0} filas importadas y se guardará su respaldo.`,
      warning: remaining ? 'Podrá reanudarla más tarde para trabajar esas filas. No se pueden adjuntar archivos nuevos.' : undefined,
      confirmText: 'Finalizar',
      tone: 'primary',
    }).subscribe((ok) => {
      if (!ok) return;
      this.busy.set(true);
      this._api.finalize(this.companyId, s.id).pipe(finalize(() => this.busy.set(false))).subscribe({
        next: (r) => {
          this.session.update((cur) => (cur ? { ...cur, status: r.status, counts: r.counts, pending_rows: r.pending_rows, can_resume: r.status === 'paused', can_cancel: false } : cur));
          this._notification.success(r.status === 'paused' ? 'Sesión finalizada. Puede reanudarla cuando quiera.' : 'Sesión completada.');
          this.afterProcessing();
        },
        error: (err) => this._notification.error(err?.error?.message ?? 'No se pudo finalizar la sesión.'),
      });
    });
  }

  /** Revalida en bloque las filas fallidas; quedan listas para ejecutar, pero no se ejecuta nada. */
  retryFailed(): void {
    const s = this.session();
    if (!s) return;
    this._confirm.confirm({
      title: '¿Reintentar las filas fallidas?',
      message: `Se revalidarán ${s.counts.failed ?? 0} filas fallidas y volverán a la lista de listas para ejecutar. No se ejecuta nada todavía.`,
      confirmText: 'Reintentar',
      tone: 'primary',
    }).subscribe((ok) => {
      if (!ok) return;
      this.busy.set(true);
      this._api.retryFailed(this.companyId, s.id).pipe(finalize(() => this.busy.set(false))).subscribe({
        next: (result) => {
          this._notification.success(retryFailedMessage(result));
          this.refreshSession();
        },
        error: (err) => this._notification.error(err?.error?.message ?? 'No se pudo reintentar las filas fallidas.'),
      });
    });
  }

  execute(): void {
    const s = this.session();
    if (!s) return;
    const ready = s.counts.ready ?? 0;
    const pending = totalOpen(s.counts) - ready;
    this._confirm.confirm({
      title: '¿Ejecutar la importación?',
      message: pending > 0
        ? `Se importarán ${ready} filas listas. Quedan ${pending} sin procesar; podrá ejecutarlas después.`
        : `Se importarán ${ready} filas listas.`,
      warning: s.first_execution
        ? (this.kind.periodStep
          ? `Al ejecutar, esta sesión queda como la definitiva del mes ${s.period ?? ''}: no podrá adjuntar otro archivo a ella y, cuando se importe la primera fila, tampoco podrá cancelarla. Solo podrá continuar trabajando sus filas. No afecta a otros meses: cada mes, de este año o de otro, se importa en una sesión nueva con «Importar otro mes».`
          : `Al ejecutar, esta sesión queda como la definitiva de ${this.kind.title} para la empresa: no podrá adjuntar otro archivo y, cuando se importe la primera fila, tampoco podrá cancelarla. Solo podrá continuar trabajando sus filas.`)
        : this.kind.executeWarning,
      confirmText: 'Ejecutar',
      tone: 'primary',
    }).subscribe((ok) => {
      if (!ok) return;
      this.busy.set(true);
      this._api.execute(this.companyId, s.id).pipe(finalize(() => this.busy.set(false))).subscribe({
        next: () => {
          this.run.set({ base: { imported: s.counts.imported ?? 0, failed: s.counts.failed ?? 0 }, startedAt: Date.now(), finishedAt: null });
          this.session.set({ ...s, status: 'processing' });
          this.poll();
        },
        error: (err) => this._notification.error(err?.error?.message ?? 'No se pudo ejecutar la importación.'),
      });
    });
  }

  private poll(): void {
    const id = this.session()!.id;
    // Un error transitorio (API reiniciándose, red) NO debe matar el sondeo: se ignora y se reintenta en el
    // siguiente ciclo. Solo tras varios fallos seguidos se avisa, y se sigue intentando.
    let consecutiveErrors = 0;
    interval(POLL_MS).pipe(
      switchMap(() => this._api.progress(this.companyId, id).pipe(
        tap(() => { consecutiveErrors = 0; }),
        catchError(() => {
          if (++consecutiveErrors === 5) {
            this._notification.error('Se perdió la conexión con el avance de la importación. Sigue en el servidor; se reintenta automáticamente.');
          }

          return of(null);
        }),
      )),
      filter((p): p is NonNullable<typeof p> => p !== null),
      takeWhile((p) => p.status === 'processing', true),
      takeUntilDestroyed(this._destroyRef),
    ).subscribe((p) => {
      this.session.update((s) => (s ? { ...s, status: p.status, counts: p.counts } : s));
      if (p.status !== 'processing') {
        this.run.update((r) => (r ? { ...r, finishedAt: Date.now() } : r));
        this._notification.success(`Importación terminada: ${p.counts.imported ?? 0} importadas, ${p.counts.failed ?? 0} fallidas.`);
        this.afterProcessing();
      }
    });
  }

  /** Al terminar, la sesión sigue abierta (hay filas por trabajar) o quedó cerrada con su respaldo. */
  private afterProcessing(): void {
    const id = this.session()?.id;
    if (!id) return;
    this._api.session(this.companyId, id).subscribe((current) => this.session.set(current));
  }

  /** Reasigna la cuenta maestra a la cuenta mayor del archivo, con el popup estándar (cambia configuración contable). */
  /** La cuenta se puede asignar cuando la empresa ya tiene Aduana, Contabilidad y plan de cuentas (si no, otro requisito bloquea). */
  readonly canAssignMaster = computed(() => {
    const modules = this.requirements().modules;
    return !!modules && modules.aduana && modules.contabilidad && modules.account_plan;
  });

  /** Elige la cuenta maestra entre las del plan de la empresa (consignatarios: no hay archivo que la dicte). */
  assignMaster(): void {
    this.openAssignDialog({
      masterName: this.kind.masterName ?? '', current: this.master(), membersLabel: this.kind.memberLabelPlural,
      hint: 'Solo se ofrecen cuentas de clase Activo que trabajan con auxiliar con RUT.',
      path: 'master-account',
    });
  }

  /** Cuenta maestra adicional de los requisitos (p. ej. Retención 2ª Categoría), si la importación la declara. */
  extraAccount(categoryCode: string) {
    return this.requirements().extra_accounts?.find((a) => a.category_code === categoryCode) ?? null;
  }

  /** Cuenta de IVA ya asignada pero sin asociar al impuesto IVA GENERAL: se ofrece asociarla. */
  extraWarning(account: ExtraMasterAccount): AccountWarning | null {
    if (!account.account || account.tax_linked !== false) return null;
    return {
      message: `La cuenta ${account.account.display_code} es la maestra ${account.label}, pero no está asociada al impuesto IVA GENERAL: la centralización no resolverá esta cuenta para el IVA.`,
      hint: null, actionLabel: 'Asociar al impuesto',
    };
  }

  /** Asocia al impuesto IVA GENERAL la cuenta que ya es la maestra (volver a asignarla crea o corrige la asociación). */
  linkExtra(extra: { path: string }, account: ExtraMasterAccount): void {
    if (!account.account) return;
    this.busy.set(true);
    this._api.assignMasterAccount(this.companyId, { type: account.account.node_type, account_id: account.account.account_id }, extra.path)
      .pipe(finalize(() => this.busy.set(false))).subscribe({
        next: (requirements) => { this.requirements.set(requirements); this._notification.success('Cuenta asociada al impuesto IVA GENERAL.'); },
        error: (err) => this._notification.error(err?.error?.message ?? 'No se pudo asociar la cuenta al impuesto.'),
      });
  }

  assignExtra(extra: { path: string; hint: string }, account: ExtraMasterAccount): void {
    this.openAssignDialog({ masterName: account.label, current: account.account, hint: extra.hint, path: extra.path });
  }

  private openAssignDialog(o: { masterName: string; current: MasterAccountAssignData['current']; hint: string; membersLabel?: string; path: string }): void {
    this._dialog.open(MasterAccountAssignDialogComponent, {
      panelClass: 'dialog-panel', width: '560px', maxWidth: '95vw', maxHeight: '92vh',
      data: {
        masterName: o.masterName, current: o.current, hint: o.hint, membersLabel: o.membersLabel,
        load: () => this._api.masterAccountOptions(this.companyId, o.path),
        assign: (account) => this._api.assignMasterAccount(this.companyId, account, o.path),
      } satisfies MasterAccountAssignData,
    }).afterClosed().subscribe((requirements) => {
      if (!requirements) return;
      this.requirements.set(requirements);
      this.syncBlockersAlert();
    });
  }

  /** Muestra el aviso de bloqueo mientras haya requisitos sin cumplir y lo retira al resolverlos. */
  private syncBlockersAlert(): void {
    const r = this.requirements();
    if (!r.ready) {
      this._alert.showAlert({ appearance: 'border', type: 'error', name: this.alertName, message: r.blockers.map((b) => b.message).join(' ') });
    } else {
      this._alert.dismiss(this.alertName);
    }
  }

  reassignMaster(): void {
    const s = this.session();
    const check = s?.account_check;
    if (!s || !check?.target) return;
    const affected = check.impact.members_on_current_master;
    this._confirm.confirm({
      title: '¿Reasignar la cuenta maestra?',
      message: `La cuenta maestra ${this.kind.masterName} pasará a ${check.target.code} (${check.target.name}).`
        + (affected > 0 ? ` ${affected} auxiliares con la cuenta actual dejarán de contar como ${this.kind.memberLabelPlural} hasta recibir la nueva; los que están en el archivo la reciben al importarse.` : ''),
      warning: 'Cambia la configuración contable de la empresa',
      confirmText: 'Reasignar',
    }).subscribe((ok) => {
      if (!ok) return;
      this.busy.set(true);
      this._api.reassignMasterAccount(this.companyId, s.id).pipe(finalize(() => this.busy.set(false))).subscribe({
        next: (session) => { this.session.set(session); this._notification.success('Cuenta maestra reasignada.'); },
        error: (err) => this._notification.error(err?.error?.message ?? 'No se pudo reasignar la cuenta maestra.'),
      });
    });
  }

  /** Paso intermedio: registra la decisión de Soporte (o cancela la sesión) y pasa a revisar las filas. */
  confirmAccountReview(decision: AccountReviewDecision): void {
    const s = this.session();
    if (!s) return;
    if (decision.action === 'cancel') { this.abort(); return; }
    const review = s.account_review;
    // Cambiar el tipo de la cuenta es una acción sobre la configuración contable: pide confirmación.
    if (decision.forceKind && review && decision.forceKind !== review.account_kind) {
      this._confirm.confirm({
        title: '¿Cambiar el tipo de auxiliar de la cuenta?',
        message: `Al ejecutar la importación, la cuenta ${review.account.display_code} pasará a trabajar con auxiliar ${decision.forceKind === 'RUT' ? 'con RUT o pasaporte' : 'de concepto (sin RUT)'}.`,
        warning: 'Solo es posible porque la cuenta no tiene auxiliares asociados',
        confirmText: 'Continuar',
        cancelText: 'Volver',
      }).subscribe((ok) => { if (ok) this.sendAccountReview(s.id, decision); });
      return;
    }
    this.sendAccountReview(s.id, decision);
  }

  private sendAccountReview(sessionId: number, decision: AccountReviewDecision): void {
    this.busy.set(true);
    const body = decision.forceKind ? { action: decision.action, force_kind: decision.forceKind } : { action: decision.action };
    this._api.confirmAccountReview(this.companyId, sessionId, body).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: (session) => { this.session.set(session); this._notification.success('Cuenta verificada. Revise las filas antes de ejecutar.'); },
      error: (err) => this._notification.error(err?.error?.message ?? 'No se pudo confirmar la verificación de la cuenta.'),
    });
  }

  abort(): void {
    const s = this.session();
    if (!s) return;
    this._confirm.confirm({
      title: '¿Cancelar la sesión?',
      message: cancelDiscardMessage(s.file_name, s.counts),
      warning: 'Acción irreversible: solo se puede cancelar una sesión sin filas importadas.',
      confirmText: 'Eliminar y cancelar',
      cancelText: 'Volver',
      tone: 'danger',
    }).subscribe((ok) => {
      if (!ok) return;
      this.busy.set(true);
      this.busyLabel.set('Cancelando la sesión…');
      this._api.abort(this.companyId, s.id).pipe(finalize(() => { this.busy.set(false); this.busyLabel.set(null); })).subscribe({
        next: () => this.session.set({ ...s, status: 'aborted', has_backup: { original: false, snapshot: false } }),
        error: (err) => this._notification.error(err?.error?.message ?? 'No se pudo cancelar la sesión.'),
      });
    });
  }

  download(file: 'original' | 'snapshot'): void {
    const s = this.session();
    if (!s) return;
    this._api.backupUrl(this.companyId, s.id, file).subscribe({
      next: (r) => window.open(r.url, '_blank', 'noopener'),
      error: (err) => this._notification.error(err?.error?.message ?? 'No se pudo obtener el respaldo.'),
    });
  }

  /** La sesión cerrada se importó con otro tipo de auxiliar: se puede abrir una nueva. */
  reimportNote(): string { return reimportText(this.session()?.reimport); }

  startOver(): void {
    this.run.set(null);
    this.session.set(null);
    this.parsed.set(null);
    this.period.set('');
    this.formatErrors.set([]);
  }

  /** Acción propia de la importación en la cabecera (p. ej. «Cuentas del libro»): abre su diálogo y, si cambió algo, refresca la sesión. */
  openHeaderAction(action: NonNullable<ImportKind['headerActions']>[number]): void {
    const s = this.session();
    if (!s) return;
    action.open({ dialog: this._dialog, companyId: this.companyId, sessionId: s.id, api: this._api, onChanged: () => this.refreshSession() });
  }
}
