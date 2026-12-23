import { ConfirmService } from '../../../shared/confirm-dialog/confirm.service';
import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, expand, forkJoin, reduce } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { ImportItem, ImportKind } from '@core/imports/import-kind';
import { NotificationService } from '@core/services/notification.service';
import { ConsigneeImportSession, ImportItemStatus, Pagination } from '@core/models/consignee-import.model';
import { ItemProblem, apiErrorMessage, itemProblems, skipConfirmMessage, statusLabel } from '../consignee-import.utils';
import { MatDialog } from '@angular/material/dialog';

const STATUSES: ImportItemStatus[] = ['ready', 'pending', 'edited', 'skipped', 'imported', 'failed'];

@Component({
  selector: 'app-import-work',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col min-h-0 overflow-hidden' },
  template: `
    <!-- Barra de filtros (mismo patrón que Logs TI) -->
    <div class="bg-white border-b border-slate-200 px-8 py-3 flex flex-col gap-3 shrink-0 shadow-sm relative z-30">
      <div class="flex flex-wrap gap-2 items-center">
        <button type="button" (click)="setStatus(null)"
          class="px-3 py-1.5 rounded-xl border text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer active:scale-95 shadow-sm"
          [class]="!status() ? 'bg-blue-600 text-white border-blue-500' : 'bg-white text-slate-400 border-slate-200 hover:bg-slate-50'">Todas</button>
        @for (s of statuses; track s) {
          <button type="button" (click)="setStatus(s)"
            class="px-3 py-1.5 rounded-xl border text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer active:scale-95 shadow-sm"
            [class]="status() === s ? 'bg-blue-600 text-white border-blue-500' : 'bg-white text-slate-400 border-slate-200 hover:bg-slate-50'">
            {{ label(s) }} ({{ session().counts[s] ?? 0 }})
          </button>
        }
      </div>
      <div class="flex flex-wrap gap-4 items-end">
        <div class="flex flex-col gap-1.5 w-72">
          <label for="issue-filter" class="text-[9px] font-black text-slate-400 uppercase tracking-widest">Problema</label>
          <select id="issue-filter" (change)="setIssue($any($event.target).value)"
            class="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 text-[10px] font-black text-slate-700 min-h-[44px] outline-none cursor-pointer hover:bg-white hover:border-blue-500 transition-all">
            <option value="">Todos los problemas</option>
            @for (code of issueCodes(); track code) {
              <option [value]="code" [selected]="issue() === code">{{ issueLabel(code) }} ({{ session().issues[code] }})</option>
            }
          </select>
        </div>
        <div class="flex flex-col gap-1.5 flex-1 min-w-[240px] max-w-md">
          <label for="search-filter" class="text-[9px] font-black text-slate-400 uppercase tracking-widest">{{ kind.searchLabel }}</label>
          <input id="search-filter" (input)="setSearch($any($event.target).value)" placeholder="Buscar..."
            class="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 text-[11px] font-black text-slate-700 min-h-[44px] outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all" />
        </div>
        @if (!readOnly() && canBulkVerify() && rows().length) {
          <button type="button" (click)="bulkVerify()"
            class="px-4 py-2.5 min-h-[44px] rounded-2xl bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 cursor-pointer">
            {{ bulkVerifyLabel() }} ({{ pagination()?.length ?? 0 }})
          </button>
        }
        @if (canGroupDuplicates()) {
          <button type="button" (click)="groupDuplicates()"
            class="px-4 py-2.5 min-h-[44px] rounded-2xl bg-slate-800 hover:bg-slate-700 text-white text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 cursor-pointer">
            Agrupar repetidos como misma ficha ({{ pagination()?.length ?? 0 }})
          </button>
        }
        @if (canSkipFiltered()) {
          <button type="button" (click)="skipFiltered()"
            class="px-4 py-2.5 min-h-[44px] rounded-2xl bg-slate-700 hover:bg-slate-600 text-white text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 cursor-pointer">
            {{ issue() || search() ? 'Omitir filtradas' : 'Omitir todas las con problemas' }}
          </button>
        }
      </div>
    </div>

    <!-- Tabla: cabecera fija, scroll en el cuerpo, footer con paginación -->
    <div class="flex-1 min-h-0 overflow-hidden flex flex-col relative bg-white">
      @if (loading()) {
        <div class="absolute inset-0 bg-white/60 backdrop-blur-md z-40 flex items-center justify-center" role="status">
          <div class="flex flex-col items-center gap-4">
            <div class="w-12 h-12 border-[5px] border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <span class="text-[11px] font-black text-blue-600 uppercase tracking-[0.4em]">Cargando filas</span>
          </div>
        </div>
      }

      <div class="flex-1 overflow-auto custom-scrollbar relative min-h-0">
        <table class="w-full text-left text-xs border-separate border-spacing-0 min-w-[1000px]">
          <thead class="sticky top-0 z-20">
            <tr class="bg-slate-500 text-white shadow-[0_4px_20px_rgba(0,0,0,0.1)]">
              <th class="px-6 py-2 font-black uppercase tracking-widest text-[8px] border-r border-white/5 w-20">Fila</th>
              <th class="px-6 py-2 font-black uppercase tracking-widest text-[8px] border-r border-white/5 w-44">Estado</th>
              @for (col of kind.columns; track col.header) {
                <th class="px-6 py-2 font-black uppercase tracking-widest text-[8px] border-r border-white/5 {{ col.widthClass ?? '' }}">{{ col.header }}</th>
              }
              <th class="px-6 py-2 font-black uppercase tracking-widest text-[8px] min-w-[22rem]">Problemas</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            @for (item of rows(); track item.id) {
              <tr (click)="openItem(item)"
                class="hover:bg-slate-50/80 transition-all border-l-[6px] border-transparent hover:border-blue-600 active:bg-blue-50"
                [class.cursor-pointer]="!readOnly()"
                [class.bg-blue-50]="selected()?.id === item.id">
                <td class="px-6 py-1.5 text-slate-500 font-bold text-[10px]">{{ item.row_number }}</td>
                <td class="px-6 py-1.5">
                  <span class="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border whitespace-nowrap"
                    [class]="statusClass(item.status)">{{ label(item.status) }}</span>
                </td>
                @for (col of kind.columns; track col.header) {
                  <td class="px-6 py-1.5 font-bold text-slate-700 text-[11px] max-w-xs truncate">{{ col.value(item) }}</td>
                }
                <td class="px-6 py-1.5 font-bold text-[10px] min-w-[22rem] max-w-md truncate" [attr.title]="problemsText(item)">
                  @for (p of problems(item); track $index) {
                    @if (!$first) { <span class="text-slate-300"> · </span> }
                    <span [class]="p.level === 'error' ? 'text-red-700' : 'text-amber-600'">{{ p.label }}</span>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td [attr.colspan]="3 + kind.columns.length" class="p-10 text-center text-[11px] font-black uppercase tracking-widest text-slate-400">No hay filas con este filtro.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <footer class="bg-slate-500 border-t border-white/10 px-8 py-3 flex justify-between items-center shrink-0 z-30 shadow-[0_-15px_40px_rgba(0,0,0,0.15)]">
        <div class="flex items-center gap-8 text-white">
          <div class="flex items-center gap-4">
            <label for="page-size" class="text-[9px] font-black uppercase tracking-widest opacity-60">Visualizar</label>
            <select id="page-size" (change)="setSize(+$any($event.target).value)"
              class="bg-white/10 border border-white/20 text-white rounded-xl px-4 py-1.5 text-[10px] font-black outline-none cursor-pointer hover:bg-white/20 transition-all">
              @for (n of sizes; track n) {
                <option [value]="n" [selected]="size() === n" class="text-slate-800">{{ n }} REGISTROS</option>
              }
            </select>
          </div>
          <div class="h-6 w-px bg-white/10"></div>
          @if (pagination(); as p) {
            <span class="text-[10px] font-black uppercase tracking-[0.3em] opacity-80">
              PÁGINA {{ p.page + 1 }} DE {{ p.lastPage + 1 }} · {{ p.startIndex }}–{{ p.endIndex }} DE {{ p.length }}
            </span>
          }
        </div>
        <div class="flex gap-4">
          <button type="button" (click)="goTo((pagination()?.page ?? 0) - 1)" [disabled]="(pagination()?.page ?? 0) === 0 || loading()"
            class="px-6 py-2 bg-white/5 hover:bg-white/15 text-white rounded-xl border border-white/10 text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer active:scale-95">
            Anterior
          </button>
          <button type="button" (click)="goTo((pagination()?.page ?? 0) + 1)" [disabled]="(pagination()?.page ?? 0) >= (pagination()?.lastPage ?? 0) || loading()"
            class="px-8 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl border border-blue-400/40 text-[10px] font-black uppercase tracking-widest transition-all shadow-xl shadow-blue-950/30 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer active:scale-95">
            Siguiente
          </button>
        </div>
      </footer>
    </div>
  `,
  styles: [`
    :host { display: flex; }
    .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
    .custom-scrollbar::-webkit-scrollbar-track { background: #f8fafc; }
    .custom-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
    .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }
  `],
})
export class ImportWorkComponent {
  readonly companyId = input.required<number>();
  readonly session = input.required<ConsigneeImportSession>();
  /** Sesión finalizada: se ven las filas pero no se omite, restaura ni verifica nada. */
  readonly readOnly = input(false);
  readonly changed = output<void>();

  /** Qué importación es: lo toma de los datos de la ruta, igual que el contenedor. */
  readonly kind = inject(ActivatedRoute).snapshot.data['kind'] as ImportKind;
  private _api = inject(this.kind.api);
  private _notification = inject(NotificationService);
  private _destroyRef = inject(DestroyRef);
  private _dialog = inject(MatDialog);
  private _confirm = inject(ConfirmService);

  readonly statuses = STATUSES;
  readonly status = signal<ImportItemStatus | null>(null);
  readonly issue = signal<string | null>(null);
  readonly search = signal('');
  readonly page = signal(0);
  readonly size = signal(50);
  readonly sizes = [10, 20, 50, 100];
  readonly loading = signal(false);
  readonly rows = signal<ImportItem[]>([]);
  readonly pagination = signal<Pagination | null>(null);
  readonly selected = signal<ImportItem | null>(null);

  /** Descarta respuestas de peticiones anteriores si el usuario ya cambió el filtro. */
  private _seq = 0;

  constructor() {
    effect(() => {
      this.status(); this.issue(); this.search(); this.page(); this.size(); this.session();
      this.load();
    });
  }

  issueCodes(): string[] { return Object.keys(this.session().issues ?? {}); }
  label(s: ImportItemStatus): string { return statusLabel(s); }
  issueLabel(code: string): string { return this.kind.issueLabels[code] ?? code; }
  /** Errores en rojo (bloquean) y advertencias sin verificar en ámbar (se confirman). */
  problems(item: ImportItem): ItemProblem[] { return itemProblems(item, this.kind.issueLabels); }
  problemsText(item: ImportItem): string { return this.problems(item).map((p) => p.label).join(' · '); }

  setStatus(s: ImportItemStatus | null): void { this.status.set(s); this.page.set(0); }
  setIssue(code: string): void { this.issue.set(code || null); this.page.set(0); }
  setSearch(text: string): void { this.search.set(text.trim()); this.page.set(0); }
  goTo(page: number): void { this.page.set(page); }
  setSize(n: number): void { this.size.set(n); this.page.set(0); }
  statusClass(s: ImportItemStatus): string {
    return {
      ready: 'bg-emerald-50 text-emerald-700 border-emerald-100', pending: 'bg-slate-50 text-slate-600 border-slate-200',
      edited: 'bg-blue-50 text-blue-700 border-blue-100', skipped: 'bg-slate-100 text-slate-500 border-slate-200',
      imported: 'bg-green-50 text-green-700 border-green-100', failed: 'bg-red-50 text-red-700 border-red-100',
    }[s] ?? 'bg-slate-50 text-slate-600 border-slate-200';
  }

  load(): void {
    const seq = ++this._seq;
    this.loading.set(true);
    this._api.listItems(this.companyId(), this.session().id, {
      status: this.status(), issue: this.issue(), search: this.search() || null, page: this.page(), size: this.size(),
    }).pipe(takeUntilDestroyed(this._destroyRef)).subscribe({
      next: (r) => {
        if (seq !== this._seq) return;
        this.loading.set(false);
        this.rows.set(r.records);
        this.pagination.set(r.pagination);
      },
      error: () => { if (seq === this._seq) this.loading.set(false); this._notification.error('No se pudieron cargar las filas.'); },
    });
  }

  /** Recorre todas las páginas del filtro vigente (no solo la visible) para verificar en bloque. */
  bulkVerify(): void {
    const fetchPage = (page: number) => this._api.listItems(this.companyId(), this.session().id, {
      status: this.status(), issue: this.issue(), search: this.search() || null, page, size: 100,
    });

    fetchPage(0).pipe(
      expand((r) => (r.pagination.page < r.pagination.lastPage ? fetchPage(r.pagination.page + 1) : EMPTY)),
      reduce((all, r) => all.concat(r.records), [] as ImportItem[]),
      takeUntilDestroyed(this._destroyRef),
    ).subscribe({
      next: (items) => this.confirmBulk(items),
      error: () => this._notification.error('No se pudieron reunir las filas del filtro.'),
    });
  }

  /** Texto del botón en bloque: cada importación puede rotularlo por problema; por defecto «Verificar todas las filas de este filtro». */
  bulkVerifyLabel(): string {
    return this.kind.bulkVerifyLabels?.[this.issue() ?? ''] ?? 'Verificar todas las filas de este filtro';
  }

  /** El filtro de problema vigente es una advertencia que esta importación deja verificar en bloque. */
  canBulkVerify(): boolean {
    const issue = this.issue();

    return !!issue && (this.kind.bulkVerifyCodes ?? []).includes(issue);
  }

  /** El filtro vigente es un repetido por RUT o documento que esta importación deja agrupar en bloque como códigos alternativos. */
  canGroupDuplicates(): boolean {
    const issue = this.issue();

    return !this.readOnly() && !!issue && (this.kind.groupDuplicateCodes ?? []).includes(issue) && this.rows().length > 0;
  }

  groupDuplicates(): void {
    const code = this.issue() ?? '';
    this._confirm.confirm({
      title: '¿Agrupar los repetidos como la misma ficha?',
      message: `En cada grupo de filas con el mismo ${code === 'RUT_DUPLICATED' ? 'RUT' : 'documento'}, la primera queda como principal y las demás agregan su código SIGAD como alternativo de esa ficha (no crean fichas nuevas). Revise algunos grupos antes de confirmar.`,
      confirmText: 'Agrupar',
      tone: 'primary',
    }).subscribe((ok) => {
      if (!ok) return;
      this._api.groupDuplicates(this.companyId(), this.session().id, code).subscribe({
        next: (r) => {
          this._notification.success(`${r.grouped} filas agrupadas en ${r.groups} fichas.`
            + (r.skipped_groups ? ` ${r.skipped_groups} grupos quedaron fuera porque su primera fila tiene otros problemas.` : ''));
          this.setIssue('');
          this.changed.emit();
        },
        error: (err) => this._notification.error(apiErrorMessage(err, 'No se pudieron agrupar los repetidos.')),
      });
    });
  }

  private confirmBulk(all: ImportItem[]): void {
    const code = this.issue() ?? '';
    // Las filas con caracteres sin deducir (needs_edit) no se pueden verificar: solo se resuelven editando el texto. El servidor las salta.
    const items = all.filter((r) => !r.warnings.some((w) => w.code === code && w.needs_edit && !w.verified));
    const skipped = all.length - items.length;
    if (items.length === 0) {
      this._notification.error(`${skipped} fila(s) tienen caracteres que no se pudieron deducir: ábralas, corrija el nombre y guarde.`);

      return;
    }
    const sample = items.slice(0, 3).flatMap((r) => r.warnings.filter((w) => w.code === code && !w.verified).map((w) => `${w.original} → ${w.suggested}`));
    const custom = this.kind.bulkVerifyConfirm?.[code]?.(items);
    this._confirm.confirm({
      title: custom?.title ?? '¿Verificar en bloque?',
      message: custom?.message ?? `Se darán por correctas las sugerencias de ${items.length} filas. Ejemplos: ${sample.join(' · ')}`
        + (skipped ? ` (${skipped} fila(s) con caracteres sin deducir quedan fuera: corríjalas editando el nombre.)` : ''),
      confirmText: custom?.confirmText ?? 'Verificar',
      tone: 'primary',
    }).subscribe((ok) => {
      if (!ok) return;
      this._api.bulkVerify(this.companyId(), this.session().id, code, items.map((r) => r.id)).subscribe({
        next: (r) => { this._notification.success(`${r.verified} filas verificadas.`); this.setIssue(''); this.changed.emit(); },
        error: (err) => this._notification.error(apiErrorMessage(err, 'No se pudo verificar en bloque.')),
      });
    });
  }

  /** Visible si hay filas con problemas y el filtro de estado no las excluye (omitir solo aplica a pendientes y en revisión). */
  canSkipFiltered(): boolean {
    const counts = this.session().counts;
    const hasOpen = (counts.pending ?? 0) + (counts.edited ?? 0) > 0;
    const s = this.status();

    return !this.readOnly() && hasOpen && (s === null || s === 'pending' || s === 'edited');
  }

  /** Cuenta en el servidor lo que se omitiría (pendientes + en revisión del filtro) antes de pedir confirmación. */
  skipFiltered(): void {
    const statuses: ImportItemStatus[] = this.status() ? [this.status()!] : ['pending', 'edited'];
    forkJoin(statuses.map((st) => this._api.listItems(this.companyId(), this.session().id, {
      status: st, issue: this.issue(), search: this.search() || null, page: 0, size: 10,
    }))).pipe(takeUntilDestroyed(this._destroyRef)).subscribe({
      next: (pages) => {
        const total = pages.reduce((sum, p) => sum + p.pagination.length, 0);
        if (total === 0) { this._notification.info('No hay filas pendientes en este filtro.'); return; }
        this.confirmSkip(total);
      },
      error: () => this._notification.error('No se pudieron contar las filas del filtro.'),
    });
  }

  private confirmSkip(total: number): void {
    const issue = this.issue();
    this._confirm.confirm({
      title: '¿Omitir las filas filtradas?',
      message: skipConfirmMessage(total, issue ? this.issueLabel(issue) : null),
      confirmText: 'Omitir',
      tone: 'danger',
    }).subscribe((ok) => {
      if (!ok) return;
      this._api.skipItems(this.companyId(), this.session().id, { status: this.status(), issue, search: this.search() || null }).subscribe({
        next: (r) => { this._notification.success(`${r.skipped} filas omitidas.`); this.setIssue(''); this.changed.emit(); },
        error: (err) => this._notification.error(apiErrorMessage(err, 'No se pudo omitir en bloque.')),
      });
    });
  }

  /** La fila se edita en un diálogo propio de cada importación (cabecera con cierre, contenido con scroll, pie fijo). */
  openItem(item: ImportItem): void {
    if (this.readOnly()) return;
    this.selected.set(item);
    this.kind.openItem({
      dialog: this._dialog, companyId: this.companyId(), sessionId: this.session().id, item, api: this._api, onChanged: () => this.changed.emit(),
    }).afterClosed().subscribe(() => this.selected.set(null));
  }
}
