import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { ImportColumn, ImportItem, ImportKind } from '@core/imports/import-kind';
import { ConsigneeImportSession, ImportBackup, ImportHistoryPage, ImportHistoryRow } from '@core/models/consignee-import.model';
import { NotificationService } from '@core/services/notification.service';

const REASON_LABELS: Record<ImportBackup['reason'], string> = {
  opened: 'Archivo original',
  finalized: 'Finalización',
  completed: 'Cierre completo',
  aborted: 'Cancelación',
  auto_paused: 'Pausa por inactividad',
  purge: 'Antes de la purga de 30 días',
  closed_manual: 'Cierre definitivo',
};

const PAGE_SIZE = 25;
const SEARCH_DEBOUNCE_MS = 300;

/** Historial de una sesión de importación: respaldos en S3 (descarga) y visor de solo lectura de las filas importadas. */
@Component({
  selector: 'app-import-history',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="bg-white rounded-2xl border border-slate-200 p-6 space-y-4" aria-labelledby="import-history-title">
      <h2 id="import-history-title" class="text-sm font-black uppercase tracking-wide text-slate-800">Historial y respaldos</h2>

      @if (loadingBackups()) {
        <p class="text-sm text-slate-600" role="status">Cargando respaldos…</p>
      } @else if (backupsError(); as error) {
        <p class="text-sm text-red-700" role="alert">{{ error }}</p>
      } @else if (!backups().length) {
        <p class="text-sm text-slate-600">Aún no hay respaldos.</p>
      } @else {
        <ul class="divide-y divide-slate-100 text-sm">
          @for (b of backups(); track b.id) {
            <li class="py-2 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p class="font-bold text-slate-800">{{ label(b) }}</p>
                <p class="text-xs text-slate-600">
                  {{ b.created_at }}
                  @if (b.kind === 'snapshot') { · {{ b.rows_count }} filas · {{ b.imported_count }} importadas }
                  @if (b.created_by) { · {{ b.created_by }} }
                </p>
              </div>
              @if (b.superseded || b.deleted) {
                <span class="text-xs font-bold text-slate-600">{{ b.deleted && !b.superseded ? 'Eliminado' : 'Reemplazado por uno más reciente' }}</span>
              } @else {
                <div class="flex gap-2">
                  @if (b.kind === 'snapshot' && b.imported_count > 0) {
                    <button type="button" (click)="view(b)" [attr.aria-pressed]="selected()?.id === b.id"
                      class="cursor-pointer px-3 py-1.5 rounded-lg border border-slate-300 font-bold hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600">
                      Ver filas importadas
                    </button>
                  }
                  <button type="button" (click)="download(b)" [attr.aria-label]="'Descargar ' + label(b)"
                    class="cursor-pointer px-3 py-1.5 rounded-lg border border-slate-300 font-bold hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600">
                    Descargar
                  </button>
                </div>
              }
            </li>
          }
        </ul>
      }

      @if (selected(); as sel) {
        <div class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-xs font-black uppercase tracking-wider text-slate-600">Filas importadas · {{ label(sel) }}</p>
            <label class="sr-only" for="import-history-search">Buscar en las filas importadas</label>
            <input id="import-history-search" type="search" [value]="search()" (input)="onSearch($event)" placeholder="Buscar por nombre o RUT"
              class="w-64 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-blue-600" />
          </div>

          @if (rowsError(); as error) {
            <p class="text-sm text-red-700" role="alert">{{ error }}</p>
          } @else if (!page() && loadingRows()) {
            <p class="text-sm text-slate-600" role="status">Cargando filas…</p>
          } @else if (!page()?.records?.length) {
            <p class="text-sm text-slate-600">No hay filas importadas que coincidan.</p>
          } @else {
            <div [attr.aria-busy]="loadingRows()" [class.opacity-60]="loadingRows()" class="space-y-3 transition-opacity">
            <table class="w-full text-left text-xs">
              <caption class="sr-only">Filas importadas del respaldo seleccionado</caption>
              <thead>
                <tr class="text-slate-600 uppercase">
                  <th scope="col" class="py-1 pr-3">Fila</th>
                  @for (c of kind.columns; track c.header) { <th scope="col" class="py-1 pr-3">{{ c.header }}</th> }
                </tr>
              </thead>
              <tbody>
                @for (r of page()!.records; track r.row_number) {
                  <tr class="border-t border-slate-100">
                    <td class="py-1 pr-3 font-mono">{{ r.row_number }}</td>
                    @for (c of kind.columns; track c.header) { <td class="py-1 pr-3">{{ cell(c, r) }}</td> }
                  </tr>
                }
              </tbody>
            </table>
            <div class="flex items-center justify-between text-xs text-slate-600">
              <span>{{ page()!.pagination.startIndex }}–{{ page()!.pagination.endIndex }} de {{ page()!.pagination.length }}</span>
              <span class="flex gap-2">
                <button type="button" (click)="go(-1)" [disabled]="page()!.pagination.page === 0"
                  class="cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 px-3 py-1 rounded-lg border border-slate-300">Anterior</button>
                <button type="button" (click)="go(1)" [disabled]="page()!.pagination.page >= page()!.pagination.lastPage"
                  class="cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 px-3 py-1 rounded-lg border border-slate-300">Siguiente</button>
              </span>
            </div>
            </div>
          }
        </div>
      }
    </section>
  `,
})
export class ImportHistoryComponent implements OnInit {
  readonly companyId = input.required<number>();
  readonly session = input.required<ConsigneeImportSession>();

  /** Qué importación es: su `ImportKind` viene en los datos de la ruta (mismo que la pantalla que lo contiene). */
  readonly kind = inject(ActivatedRoute).snapshot.data['kind'] as ImportKind;
  private readonly _api = inject(this.kind.api);
  private readonly _notification = inject(NotificationService);
  private readonly _destroyRef = inject(DestroyRef);

  readonly backups = signal<ImportBackup[]>([]);
  readonly loadingBackups = signal(true);
  readonly backupsError = signal<string | null>(null);
  readonly selected = signal<ImportBackup | null>(null);
  readonly page = signal<ImportHistoryPage | null>(null);
  readonly loadingRows = signal(false);
  readonly rowsError = signal<string | null>(null);
  readonly search = signal('');
  private pageIndex = 0;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this._destroyRef.onDestroy(() => { if (this.searchTimer) clearTimeout(this.searchTimer); });
    this._api.backups(this.companyId(), this.session().id).pipe(
      finalize(() => this.loadingBackups.set(false)),
      takeUntilDestroyed(this._destroyRef),
    ).subscribe({
      next: (list) => this.backups.set(list),
      error: (err) => this.backupsError.set(err?.error?.message ?? 'No se pudieron cargar los respaldos.'),
    });
  }

  label(b: ImportBackup): string {
    return REASON_LABELS[b.reason] ?? b.reason;
  }

  /** Celda de una fila del historial con las mismas columnas de la importación; una fila con otra forma no rompe la tabla. */
  cell(column: ImportColumn, row: ImportHistoryRow): string {
    try {
      return column.value({ original: row.original ?? {}, normalized: row.normalized ?? {} } as unknown as ImportItem);
    } catch {
      return '';
    }
  }

  view(b: ImportBackup): void {
    this.selected.set(b);
    this.pageIndex = 0;
    this.search.set('');
    this.loadRows();
  }

  go(delta: number): void {
    this.pageIndex = Math.max(0, this.pageIndex + delta);
    this.loadRows();
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => { this.pageIndex = 0; this.loadRows(); }, SEARCH_DEBOUNCE_MS);
  }

  download(b: ImportBackup): void {
    this._api.backupUrl(this.companyId(), this.session().id, b.kind, b.id).subscribe({
      next: (r) => window.open(r.url, '_blank', 'noopener'),
      error: (err) => this._notification.error(err?.error?.message ?? 'No se pudo obtener el respaldo.'),
    });
  }

  private loadRows(): void {
    const selected = this.selected();
    if (!selected) return;
    this.loadingRows.set(true);
    this.rowsError.set(null);
    this._api.history(this.companyId(), this.session().id, { backupId: selected.id, search: this.search(), page: this.pageIndex, size: PAGE_SIZE }).pipe(
      finalize(() => this.loadingRows.set(false)),
      takeUntilDestroyed(this._destroyRef),
    ).subscribe({
      next: (p) => this.page.set(p),
      error: (err) => this.rowsError.set(err?.error?.message ?? 'No se pudieron cargar las filas.'),
    });
  }
}
