import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Observable, map, of, switchMap } from 'rxjs';
import { rememberableOf } from '@core/imports/alternate-codes';
import { TRANSFER_BOOK_ISSUE_LABELS } from '@core/imports/sigad-libro-v1';
import { RememberablePair } from '@core/models/import-alternate.model';
import {
  AuxiliaryOption, CostCenterOption, TransferBookIssue, TransferBookItem, TransferBookItemEdit, TransferBookLine, TransferBookLineChoice,
} from '@core/models/transfer-book-import.model';
import { IncomePayment, PaymentDocumentOption } from '@core/models/income-book-import.model';
import { NotificationService } from '@core/services/notification.service';
import { TransferBookImportService } from '@core/services/transfer-book-import.service';
import { ConfirmService } from '../../../shared/confirm-dialog/confirm.service';
import { statusLabel } from '../../consignee-import/consignee-import.utils';
import { DialogFooterComponent } from '../../puc-manager/dialogs/shared/footer/footer.component';
import { DialogHeaderComponent } from '../../puc-manager/dialogs/shared/header/header.component';
import { HEADER_HELP, LineCell, balanceState, cellExplanation, headerWarnings, issuesOfLine, money, sourceLabel, wholeVoucherIssues } from '../transfer-book-import.utils';

export interface TransferBookItemDialogData {
  companyId: number;
  sessionId: number;
  item: TransferBookItem;
  api: TransferBookImportService;
  /** Avisa a la vista de trabajo que la fila cambió (refresca contadores y tabla). */
  onChanged: () => void;
  /** Textos y resumen propios del libro (por defecto, los del Libro de Traspasos). */
  view?: BookItemView;
}

/** Lo que cambia entre libros en el modal: títulos, rótulos, notas de omisión y resumen de cabecera. */
export interface BookItemView {
  title: (item: TransferBookItem) => string;
  typeLabel: string;
  originText: string;
  issueLabels: Record<string, string>;
  skipNotes: Record<string, string>;
  summary?: (item: TransferBookItem) => { label: string; value: string }[];
  /** Fecha de cabecera que Soporte puede corregir (compras: emisión). `edit` arma lo que se envía a updateItem. */
  headerDate?: {
    label: string;
    value: (item: TransferBookItem) => string | null;
    source: (item: TransferBookItem) => string;
    edit: (date: string) => TransferBookItemEdit;
  };
  /** Medios de pago editables antes de ejecutar (libro de ingresos): documento y número por línea de caja o banco. */
  payments?: {
    list: (item: TransferBookItem) => IncomePayment[];
    options: (companyId: number) => Observable<PaymentDocumentOption[]>;
  };
}

export const TRANSFER_VIEW: BookItemView = {
  title: (item) => `Comprobante TCT ${item.normalized.number}`,
  typeLabel: 'Traspaso',
  originText: 'Origen: Comprobante manual · queda importado e inmutable (una corrección se registra con una reversa).',
  issueLabels: TRANSFER_BOOK_ISSUE_LABELS,
  skipNotes: { already_imported: 'Ya importado: este número SIGAD ya existe como comprobante en la empresa.' },
};

/** Observación de una línea: el error o la advertencia sin confirmar, con su nivel para pintarla. */
interface LineIssue { issue: TransferBookIssue; error: boolean; }

const AUXILIARY_PICKER_CODES = ['AUXILIARY_REQUIRED', 'AUXILIARY_AMBIGUOUS', 'AUXILIARY_KIND_MISMATCH', 'AUXILIARY_NOT_ASSOCIATED'];
const COST_CENTER_PICKER_CODES = ['COST_CENTER_REQUIRED', 'COST_CENTER_NOT_FOUND'];
const CONFIRM_ONLY_CODES = ['AUXILIARY_BY_RUT', 'AUXILIARY_BY_NAME', 'COST_CENTER_IGNORED', 'COST_CENTER_NOT_APPLICABLE'];

/**
 * Previsualización del comprobante que se generará (calca la cabecera y la grilla de movimientos del Portal Cliente) con las
 * observaciones de cada línea y sus salidas. La configuración de la cuenta manda: lo que cambia una cuenta pide confirmación.
 */
@Component({
  selector: 'app-transfer-book-item-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogHeaderComponent, DialogFooterComponent, MatTooltipModule],
  template: `
    <div class="standard-dialog-container relative">
      <app-dialog-header [title]="view.title(item()) + ' · ' + statusText()" [showCloseButton]="true" (closeDialog)="dialogRef.close()"></app-dialog-header>

      <div class="standard-dialog-content p-6 space-y-4">
        <!-- Cabecera: misma información que el resumen del comprobante en el Portal Cliente -->
        <section class="rounded-2xl border border-slate-200 bg-white px-5 py-4" aria-label="Cabecera del comprobante">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span class="font-semibold text-slate-700">{{ voucher().date ?? 'Sin fecha' }}</span>
            <span class="px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-xs font-semibold uppercase tracking-wide border border-indigo-100">{{ view.typeLabel }}</span>
            <span class="text-slate-500 cursor-help" tabindex="0" [matTooltip]="help.folio" matTooltipClass="sigad-trace-tooltip" matTooltipPosition="above">Folio
              <strong class="text-slate-800">{{ item().result?.folio ? '#' + item().result!.folio : 'se asigna al ejecutar' }}</strong>
            </span>
            <span class="text-slate-500 cursor-help" tabindex="0" [matTooltip]="help.external" matTooltipClass="sigad-trace-tooltip" matTooltipPosition="above">Folio externo <strong class="text-slate-800">{{ voucher().type }} {{ voucher().number }}</strong></span>
            <span class="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-xs font-semibold border border-indigo-100 cursor-help" tabindex="0" [matTooltip]="help.imported" matTooltipClass="sigad-trace-tooltip" matTooltipPosition="above">Importado · SIGAD</span>
          </div>
          @if (!view.summary) {
            <p class="mt-2 text-sm text-slate-600"><span class="font-medium text-slate-700">Glosa:</span> <span class="italic">{{ voucher().gloss || 'Sin glosa' }}</span></p>
          }
          @if (view.summary) {
            <dl class="mt-3 grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
              @for (s of view.summary(item()); track s.label) {
                <div><dt class="text-[11px] text-slate-500">{{ s.label }}</dt><dd class="font-semibold text-slate-800">{{ s.value }}</dd></div>
              }
            </dl>
          }
          @if (view.headerDate; as hd) {
            <div class="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <label for="header-date" class="font-medium text-slate-700">{{ hd.label }}</label>
              <input id="header-date" type="date" class="border rounded-lg px-2 py-1" [value]="hd.value(item()) ?? ''"
                     [disabled]="busy() || readOnly()" (change)="saveHeaderDate($any($event.target).value)" aria-describedby="header-date-source" />
              <span id="header-date-source" class="text-xs text-slate-500">{{ hd.source(item()) }}</span>
            </div>
          }
          <p class="mt-1 text-xs text-slate-500">{{ view.originText }}</p>
        </section>

        @if (view.payments; as pv) {
          <section class="rounded-2xl border border-slate-200 bg-white px-5 py-4" aria-label="Medios de pago">
            <h3 class="text-[10px] font-black uppercase tracking-widest text-slate-600">Medios de pago</h3>
            <p class="mt-1 text-xs text-slate-600">Por defecto «Importado SIGAD». Puede cambiarlo por el medio real antes de ejecutar; un cheque exige número.</p>
            <ul class="mt-2 space-y-2">
              @for (p of pv.list(item()); track p.index) {
                <li class="flex flex-wrap items-center gap-2 text-sm">
                  <span class="min-w-40 font-semibold text-slate-800">{{ p.account_display }} · {{ money(p.amount) }}</span>
                  <label class="sr-only" [for]="'pay-doc-' + p.index">Documento del medio de pago de la línea {{ p.index + 1 }}</label>
                  <select [id]="'pay-doc-' + p.index" class="border rounded-lg px-2 py-1" [disabled]="busy() || readOnly()"
                          (change)="setPaymentDraft(p, { documentId: +$any($event.target).value })">
                    @for (o of paymentOptions(); track o.id) {
                      <option [value]="o.id" [selected]="o.id === paymentDraft(p).documentId">{{ o.name }}</option>
                    }
                  </select>
                  <label class="sr-only" [for]="'pay-num-' + p.index">Número de documento de la línea {{ p.index + 1 }}</label>
                  <input [id]="'pay-num-' + p.index" type="text" maxlength="30" class="border rounded-lg px-2 py-1 w-32" placeholder="Nº documento"
                         [value]="paymentDraft(p).number" [disabled]="busy() || readOnly()" [attr.aria-invalid]="!!paymentError(p)"
                         [attr.aria-describedby]="paymentError(p) ? 'pay-err-' + p.index : null"
                         (input)="setPaymentDraft(p, { number: $any($event.target).value })" />
                  <button type="button" [class]="actionSecondary" (click)="savePayment(p)" [disabled]="busy() || readOnly() || !!paymentError(p)">Guardar</button>
                  @if (paymentError(p); as err) { <span [id]="'pay-err-' + p.index" class="text-xs font-semibold text-red-700" role="alert">{{ err }}</span> }
                </li>
              }
            </ul>
          </section>
        }

        @if (skipNote(); as note) {
          <p class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700" role="status">{{ note }}</p>
        }

        @if (voucherIssues().length || item().failure_message) {
          <section class="rounded-2xl border border-red-200 bg-red-50 px-4 py-3" role="alert" aria-label="Errores del comprobante">
            <h3 class="text-[10px] font-black uppercase tracking-widest text-red-700">Corregir antes de importar</h3>
            <ul class="mt-2 space-y-1">
              @for (e of voucherIssues(); track $index) { <li class="text-xs font-semibold text-red-800">• {{ e.message }}</li> }
              @if (item().failure_message) { <li class="text-xs font-semibold text-red-800">• {{ item().failure_message }}</li> }
            </ul>
            <p class="mt-2 text-[11px] text-red-800">Estos datos vienen del archivo: se corrigen en SIGAD. Si no se puede, omita el comprobante.</p>
          </section>
        }

        @if (documentWarnings().length && !readOnly()) {
          <section class="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3" aria-label="Advertencias del documento">
            <h3 class="text-[10px] font-black uppercase tracking-widest text-amber-800">Confirmar antes de importar</h3>
            @for (w of documentWarnings(); track w.code) {
              <p class="mt-2 text-xs font-semibold text-amber-900"><span class="font-black uppercase tracking-wide text-[10px]">{{ label(w.code) }}</span> · {{ w.message }}</p>
              <button type="button" (click)="verify(w.code)" [disabled]="busy()" [class]="action">Confirmar</button>
            }
          </section>
        }

        <!-- Grilla de movimientos -->
        <section aria-label="Asiento contable" class="rounded-2xl border border-slate-200 overflow-hidden">
          <div class="px-4 py-2 text-xs font-bold flex items-center justify-between gap-3"
            [class.bg-green-600]="balance().kind === 'square'" [class.bg-pink-600]="balance().kind === 'unbalanced'" [class.bg-amber-500]="balance().kind === 'empty'" [class.text-white]="true">
            <span class="cursor-help" tabindex="0" [matTooltip]="help.balance" matTooltipClass="sigad-trace-tooltip" matTooltipPosition="above">{{ balance().text }}</span>
            <span class="font-mono">{{ money(totals().debit) }} · {{ money(totals().credit) }}</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs">
              <caption class="sr-only">Movimientos del comprobante {{ voucher().number }}</caption>
              <thead class="bg-blue-50 text-blue-700">
                <tr>
                  <th scope="col" class="text-left font-bold px-3 py-2">Cuenta</th>
                  <th scope="col" class="text-left font-bold px-3 py-2">Auxiliar</th>
                  <th scope="col" class="text-left font-bold px-3 py-2">C. Costo</th>
                  <th scope="col" class="text-left font-bold px-3 py-2">Nº Doc</th>
                  <th scope="col" class="text-left font-bold px-3 py-2">Despacho</th>
                  <th scope="col" class="text-right font-bold px-3 py-2">Debe</th>
                  <th scope="col" class="text-right font-bold px-3 py-2">Haber</th>
                </tr>
              </thead>
              <tbody>
                @for (line of voucher().lines; track line.index) {
                  <tr class="border-t border-slate-200 align-top">
                    <td class="px-3 py-2 font-medium text-slate-800">
                      <span class="cursor-help underline decoration-dotted decoration-slate-400 underline-offset-2" tabindex="0" [matTooltip]="explain(line, 'account')" matTooltipClass="sigad-trace-tooltip" matTooltipPosition="above">{{ line.account_display }} | {{ line.account_name }}</span>
                      @if (line.gloss) { <div class="font-normal text-[11px] text-slate-500">{{ line.gloss }}</div> }
                    </td>
                    <td class="px-3 py-2">
                      <span class="cursor-help underline decoration-dotted decoration-slate-400 underline-offset-2" tabindex="0" [matTooltip]="explain(line, 'auxiliary')" matTooltipClass="sigad-trace-tooltip" matTooltipPosition="above">
                      @if (line.auxiliary_name) {
                        <span class="font-medium text-slate-800">{{ line.auxiliary_name }}</span>
                        <span class="ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold"
                          [class.bg-emerald-50]="line.auxiliary_source === 'code' || line.auxiliary_source === 'chosen' || line.auxiliary_source === 'client' || line.auxiliary_source === 'provider'" [class.text-emerald-800]="line.auxiliary_source === 'code' || line.auxiliary_source === 'chosen' || line.auxiliary_source === 'client' || line.auxiliary_source === 'provider'"
                          [class.bg-amber-50]="line.auxiliary_source === 'rut' || line.auxiliary_source === 'name'" [class.text-amber-800]="line.auxiliary_source === 'rut' || line.auxiliary_source === 'name'">{{ sourceText(line) }}</span>
                      } @else { <span class="text-slate-400">—</span> }
                      </span>
                    </td>
                    <td class="px-3 py-2"><span class="cursor-help" tabindex="0" [matTooltip]="explain(line, 'cost_center')" matTooltipClass="sigad-trace-tooltip" matTooltipPosition="above">{{ line.cost_center_name || '—' }}</span></td>
                    <td class="px-3 py-2"><span class="cursor-help" tabindex="0" [matTooltip]="explain(line, 'document_number')" matTooltipClass="sigad-trace-tooltip" matTooltipPosition="above">{{ line.document_number || '—' }}</span></td>
                    <td class="px-3 py-2"><span class="cursor-help" tabindex="0" [matTooltip]="explain(line, 'dispatch')" matTooltipClass="sigad-trace-tooltip" matTooltipPosition="above">{{ line.dispatch || '—' }}</span></td>
                    <td class="px-3 py-2 text-right font-mono"><span class="cursor-help" tabindex="0" [matTooltip]="explain(line, 'amount')" matTooltipClass="sigad-trace-tooltip" matTooltipPosition="above">{{ line.debit ? money(line.debit) : '' }}</span></td>
                    <td class="px-3 py-2 text-right font-mono"><span class="cursor-help" tabindex="0" [matTooltip]="explain(line, 'amount')" matTooltipClass="sigad-trace-tooltip" matTooltipPosition="above">{{ line.credit ? money(line.credit) : '' }}</span></td>
                  </tr>
                  @for (li of lineIssues(line); track li.issue.code + li.issue.message) {
                    <tr [class.bg-red-50]="li.error" [class.bg-amber-50]="!li.error">
                      <td colspan="7" class="px-3 py-2">
                        <p class="text-xs font-semibold" [class.text-red-800]="li.error" [class.text-amber-900]="!li.error">
                          <span class="font-black uppercase tracking-wide text-[10px]">{{ label(li.issue.code) }}</span> · {{ li.issue.message }}
                        </p>
                        @if (!readOnly()) { @switch (true) {
                          @case (confirmOnly(li.issue.code)) {
                            <button type="button" (click)="verify(li.issue.code)" [disabled]="busy()" [class]="action">Confirmar</button>
                            @if (li.issue.rememberable && li.issue.auxiliary_id) {
                              <button type="button" (click)="verifyAndRemember(li.issue)" [disabled]="busy()" [class]="actionSecondary + ' ml-2'">Verificar y recordar el código</button>
                            }
                          }
                          @case (li.issue.code === 'ACCOUNT_WITHOUT_AUXILIARY') {
                            <div class="mt-2 flex flex-wrap gap-2">
                              @if (li.issue.known && li.issue.suggested_kind && li.issue.auxiliary_id) {
                                <button type="button" (click)="configureAndAssociate(line, li.issue)" [disabled]="busy()" [class]="action">
                                  Configurar la cuenta {{ li.issue.suggested_kind === 'RUT' ? 'con RUT' : 'de concepto' }} y asociar
                                </button>
                              }
                              <button type="button" (click)="withoutAuxiliary(line)" [disabled]="busy()" [class]="actionSecondary">Importar sin auxiliar</button>
                            </div>
                          }
                          @case (li.issue.code === 'AUXILIARY_NOT_ASSOCIATED') {
                            <div class="mt-2 flex flex-wrap gap-2">
                              <button type="button" (click)="associateAndChoose(line, li.issue.auxiliary_id!, line.auxiliary_name ?? '')" [disabled]="busy()" [class]="action">Asociar a la cuenta</button>
                              <button type="button" (click)="openPicker(line)" [disabled]="busy()" [class]="actionSecondary">Elegir otro</button>
                            </div>
                          }
                          @case (pickerCode(li.issue.code)) {
                            <button type="button" (click)="openPicker(line)" [disabled]="busy()" [class]="actionSecondary + ' mt-2'">Elegir auxiliar</button>
                          }
                          @case (costCenterCode(li.issue.code)) {
                            <label class="mt-2 block text-[11px] font-bold text-slate-700" [for]="'cc-' + line.index">Centro de costo</label>
                            <select [id]="'cc-' + line.index" (change)="chooseCostCenter(line, $any($event.target).value)" [disabled]="busy()" class="mt-1 h-9 rounded-lg border border-gray-300 bg-white px-2 text-xs">
                              <option value="">Elegir…</option>
                              @for (c of costCenters(); track c.id) { <option [value]="c.id">{{ c.name }}</option> }
                            </select>
                          }
                        } }
                        @if (pickerLine() === line.index) {
                          <div class="mt-3 rounded-xl border border-slate-200 bg-white p-3 space-y-2" role="group" [attr.aria-label]="'Elegir auxiliar de la línea ' + (line.index + 1)">
                            <label class="block text-[11px] font-bold text-slate-700" [for]="'aux-search-' + line.index">Buscar auxiliar</label>
                            <input [id]="'aux-search-' + line.index" type="text" autocomplete="off" (input)="searchAuxiliaries(line, $any($event.target).value)"
                              class="h-9 w-full rounded-lg border border-gray-300 px-3 text-xs" placeholder="Nombre del auxiliar" />
                            @if (rememberPair(line); as pair) {
                              <label class="flex items-start gap-2 text-[11px] text-slate-700">
                                <input type="checkbox" class="mt-0.5" [checked]="remember()" (change)="remember.set($any($event.target).checked)" />
                                <span>Recordar el código {{ pair.analysis_code }} de la cuenta {{ line.account_display }} para la ficha elegida (resuelve todas sus líneas y los libros siguientes)</span>
                              </label>
                            }
                            @if (options().length === 0) { <p class="text-[11px] text-slate-500">No hay fichas del tipo que exige la cuenta con ese nombre.</p> }
                            <ul class="max-h-48 overflow-auto divide-y divide-slate-100">
                              @for (o of options(); track o.id) {
                                <li class="flex items-center justify-between gap-3 py-1.5">
                                  <span class="text-xs text-slate-800">{{ o.name }}
                                    <span class="ml-1 text-[10px] font-bold" [class.text-emerald-700]="o.associated" [class.text-amber-700]="!o.associated">{{ o.associated ? 'Asociada a la cuenta' : 'Se asociará a la cuenta' }}</span>
                                  </span>
                                  <button type="button" (click)="useOption(line, o)" [disabled]="busy()" [class]="action">Usar</button>
                                </li>
                              }
                            </ul>
                          </div>
                        }
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
        </section>

        <p class="text-[11px] text-slate-500">
          Observaciones pendientes: <strong>{{ pendingCount() }}</strong>.
          @if (pendingCount() === 0 && !readOnly()) { El comprobante está listo para importar. }
        </p>
      </div>

      <app-dialog-footer>
        <button type="button" (click)="dialogRef.close()" class="cursor-pointer px-4 py-2 rounded-xl border font-bold">Cerrar</button>
        @if (item().status === 'skipped' && item().skip_reason === 'manual') {
          <button type="button" (click)="restore()" [disabled]="busy()" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl border font-bold">Restaurar</button>
        } @else if (!readOnly() && item().status !== 'skipped') {
          <button type="button" (click)="skip()" [disabled]="busy()" class="cursor-pointer disabled:cursor-not-allowed px-4 py-2 rounded-xl border font-bold">Omitir comprobante</button>
        }
      </app-dialog-footer>
    </div>
  `,
})
export class TransferBookItemPanelComponent {
  readonly dialogRef = inject<MatDialogRef<TransferBookItemPanelComponent>>(MatDialogRef);
  private readonly data = inject<TransferBookItemDialogData>(MAT_DIALOG_DATA);
  private readonly _api = this.data.api;
  private readonly _notification = inject(NotificationService);
  private readonly _confirm = inject(ConfirmService);

  readonly view: BookItemView = this.data.view ?? TRANSFER_VIEW;
  readonly item = signal<TransferBookItem>(this.data.item);
  readonly busy = signal(false);
  readonly pickerLine = signal<number | null>(null);
  /** Casilla «Recordar el código»: marcada por defecto, porque es el caso común al resolver un código desconocido. */
  readonly remember = signal(true);
  readonly options = signal<AuxiliaryOption[]>([]);
  readonly costCenters = signal<CostCenterOption[]>([]);
  readonly paymentOptions = signal<PaymentDocumentOption[]>([]);
  /** Elección en curso por línea (aún no guardada). */
  readonly paymentDrafts = signal<Record<number, { documentId: number | null; number: string }>>({});

  readonly voucher = computed(() => this.item().normalized);
  readonly totals = computed(() => this.voucher().totals ?? {
    debit: this.voucher().lines.reduce((sum, l) => sum + l.debit, 0), credit: this.voucher().lines.reduce((sum, l) => sum + l.credit, 0),
  });
  readonly balance = computed(() => balanceState(this.totals().debit, this.totals().credit));
  readonly voucherIssues = computed(() => wholeVoucherIssues(this.item().errors));
  /** Importada u omitida por el sistema (ya importado, ya existe, pendiente de verificación): solo consulta. */
  readonly readOnly = computed(() => this.item().status === 'imported' || (!!this.item().skip_reason && this.item().skip_reason !== 'manual'));
  readonly skipNote = computed(() => {
    const reason = this.item().skip_reason;
    return reason && reason !== 'manual' ? this.view.skipNotes[reason] ?? null : null;
  });
  readonly documentWarnings = computed(() => headerWarnings(this.item().warnings));
  readonly pendingCount = computed(() => this.item().errors.length + this.item().warnings.filter((w) => !w.verified).length);

  readonly money = money;
  readonly help = HEADER_HELP;
  readonly action = 'mt-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[10px] font-black uppercase tracking-widest';
  readonly actionSecondary = 'cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-[10px] font-black uppercase tracking-widest';

  constructor() {
    if (this.item().errors.some((e) => COST_CENTER_PICKER_CODES.includes(e.code))) {
      this._api.costCenters(this.data.companyId).subscribe({ next: (list) => this.costCenters.set(list) });
    }
    if (this.view.payments) {
      this.view.payments.options(this.data.companyId).subscribe({
        next: (list) => this.paymentOptions.set(list),
        error: (err) => this._notification.error(err?.error?.message ?? 'No se pudieron cargar los medios de pago.'),
      });
    }
  }

  statusText(): string { return statusLabel(this.item().status); }
  label(code: string): string { return this.view.issueLabels[code] ?? code; }
  explain(line: TransferBookLine, cell: LineCell): string { return cellExplanation(line, cell); }
  sourceText(line: TransferBookLine): string { return sourceLabel(line.auxiliary_source); }
  confirmOnly(code: string): boolean { return CONFIRM_ONLY_CODES.includes(code); }
  pickerCode(code: string): boolean { return AUXILIARY_PICKER_CODES.includes(code) && code !== 'AUXILIARY_NOT_ASSOCIATED'; }
  costCenterCode(code: string): boolean { return COST_CENTER_PICKER_CODES.includes(code); }

  /** Errores y advertencias sin confirmar que apuntan a la línea. */
  lineIssues(line: TransferBookLine): LineIssue[] {
    return [
      ...issuesOfLine(this.item().errors, line.index).map((issue) => ({ issue, error: true })),
      ...issuesOfLine(this.item().warnings.filter((w) => !w.verified), line.index).map((issue) => ({ issue, error: false })),
    ];
  }

  /** Par (cuenta, código de análisis) que la línea permite recordar, tomado de sus observaciones abiertas. */
  rememberPair(line: TransferBookLine): RememberablePair | null {
    return this.lineIssues(line).map((li) => rememberableOf(li.issue)).find((p) => !!p) ?? null;
  }

  /** Confirma la advertencia «por RUT / por nombre» y recuerda el código para la ficha hallada: las demás líneas con ese código se resuelven solas. */
  verifyAndRemember(issue: TransferBookIssue): void {
    const pair = rememberableOf(issue);
    if (!pair || !issue.auxiliary_id) return;
    this.rememberAndReload(this._api.rememberCode(this.data.companyId, this.data.sessionId, pair.account_code, pair.analysis_code, issue.auxiliary_id));
  }

  private rememberAndReload(call: Observable<{ lines_resolved: number } | null>): void {
    this.busy.set(true);
    call.subscribe({
      next: (r) => {
        this.busy.set(false);
        if (!r) return;
        this._notification.success(`Código recordado: ${r.lines_resolved} líneas resueltas.`);
        this.pickerLine.set(null);
        this.reload();
      },
      error: (err) => { this.busy.set(false); this._notification.error(err?.error?.message ?? 'No se pudo recordar el código.'); },
    });
  }

  verify(code: string): void {
    this.run(this._api.verifyItem(this.data.companyId, this.item().id, [code]), 'Confirmado.');
  }

  skip(): void { this.run(this._api.skipItem(this.data.companyId, this.item().id), 'Comprobante omitido.'); }
  restore(): void { this.run(this._api.restoreItem(this.data.companyId, this.item().id), 'Comprobante restaurado.'); }

  withoutAuxiliary(line: TransferBookLine): void { this.choose({ index: line.index, without_auxiliary: true }, 'La línea se importará sin auxiliar.'); }

  chooseCostCenter(line: TransferBookLine, id: string): void {
    if (id) this.choose({ index: line.index, chosen_cost_center_id: Number(id) }, 'Centro de costo elegido.');
  }

  openPicker(line: TransferBookLine): void {
    this.pickerLine.set(line.index);
    this.searchAuxiliaries(line, '');
  }

  searchAuxiliaries(line: TransferBookLine, text: string): void {
    this._api.auxiliaryOptions(this.data.companyId, this.data.sessionId, line.account_code, text.trim()).subscribe({
      next: (list) => this.options.set(list),
      error: (err) => this._notification.error(err?.error?.message ?? 'No se pudieron cargar los auxiliares.'),
    });
  }

  useOption(line: TransferBookLine, option: AuxiliaryOption): void {
    const pair = this.rememberPair(line);
    if (pair && this.remember()) {
      const remember$ = this._api.rememberCode(this.data.companyId, this.data.sessionId, pair.account_code, pair.analysis_code, option.id);
      this.rememberAndReload(option.associated ? remember$ : this.confirmAccountChange(line.account_code, {
        title: '¿Asociar el auxiliar a la cuenta y recordar el código?',
        message: (movements) => `«${option.name}» quedará asociado a la cuenta ${line.account_display} y el código ${pair.analysis_code} se resolverá como suyo en este y en los próximos libros.${this.movementsNote(movements)}`,
        confirmText: 'Asociar y recordar',
      }).pipe(switchMap((ok) => ok
        ? this._api.associate(this.data.companyId, this.data.sessionId, line.account_code, option.id).pipe(switchMap(() => remember$))
        : of(null))));
      return;
    }
    if (option.associated) {
      this.choose({ index: line.index, chosen_auxiliary_id: option.id }, 'Auxiliar elegido.');
      this.pickerLine.set(null);
      return;
    }
    this.associateAndChoose(line, option.id, option.name);
  }

  /** Asocia la ficha a la cuenta (cambia datos compartidos: pide confirmación) y la deja elegida en la línea. */
  associateAndChoose(line: TransferBookLine, auxiliaryId: number, name: string): void {
    this.confirmAccountChange(line.account_code, {
      title: '¿Asociar el auxiliar a la cuenta?',
      message: (movements) => `${name ? `«${name}»` : 'El auxiliar'} quedará asociado a la cuenta ${line.account_display}. Podrá usarse en todos los comprobantes de esta y de futuras sesiones.${this.movementsNote(movements)}`,
      confirmText: 'Asociar a la cuenta',
    }).pipe(
      switchMap((ok) => ok ? this._api.associate(this.data.companyId, this.data.sessionId, line.account_code, auxiliaryId).pipe(map(() => true)) : of(false)),
    ).subscribe(this.afterAccountChange({ index: line.index, chosen_auxiliary_id: auxiliaryId }, 'Auxiliar asociado a la cuenta.'));
  }

  /** Cuenta sin auxiliar con un auxiliar conocido en el archivo: la cuenta pasa al tipo del auxiliar y se le asocia. */
  configureAndAssociate(line: TransferBookLine, issue: TransferBookIssue): void {
    const kind = issue.suggested_kind!;
    const kindText = kind === 'RUT' ? 'con RUT o pasaporte' : 'de concepto (sin RUT)';
    this.confirmAccountChange(line.account_code, {
      title: '¿Configurar la cuenta con auxiliar?',
      message: (movements) => `La cuenta ${line.account_display} pasará a trabajar con auxiliar ${kindText} y se le asociará el auxiliar del archivo. Afecta a todos los comprobantes de esta y de futuras sesiones.${this.movementsNote(movements)}`,
      confirmText: 'Configurar y asociar',
    }).pipe(
      switchMap((ok) => ok
        ? this._api.configureAccount(this.data.companyId, this.data.sessionId, line.account_code, kind).pipe(
          switchMap(() => this._api.associate(this.data.companyId, this.data.sessionId, line.account_code, issue.auxiliary_id!)), map(() => true))
        : of(false)),
    ).subscribe(this.afterAccountChange(null, 'Cuenta configurada y auxiliar asociado.'));
  }

  /** Muestra la confirmación con los movimientos previos de la cuenta que no tienen auxiliar (el cambio no los modifica). */
  private confirmAccountChange(code: string, text: { title: string; message: (movements: number) => string; confirmText: string }): Observable<boolean> {
    return this._api.accounts(this.data.companyId, this.data.sessionId).pipe(
      map((accounts) => accounts.find((a) => a.code === code)?.movements_without_auxiliary ?? 0),
      switchMap((movements) => this._confirm.confirm({
        title: text.title, message: text.message(movements), warning: 'Es un cambio en el plan de la empresa: queda registrado.', confirmText: text.confirmText, tone: 'danger',
      })),
    );
  }

  private movementsNote(movements: number): string {
    return movements > 0 ? ` Hay ${movements} movimientos anteriores en esta cuenta sin auxiliar; no se modifican.` : '';
  }

  /** Tras cambiar la cuenta el servidor reevaluó la sesión: se vuelve a leer la fila y, si corresponde, se aplica la elección. */
  private afterAccountChange(choice: TransferBookLineChoice | null, message: string) {
    return {
      next: (ok: boolean) => {
        if (!ok) return;
        this._notification.success(message);
        if (choice) { this.choose(choice, message, true); this.pickerLine.set(null); } else { this.reload(); }
      },
      error: (err: { error?: { message?: string } }) => this._notification.error(err?.error?.message ?? 'No se pudo cambiar la cuenta.'),
    };
  }

  /** Guarda la fecha de cabecera corregida (compras: emisión) como decisión de Soporte. */
  saveHeaderDate(value: string): void {
    const hd = this.view.headerDate;
    if (!hd || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
    this.run(this._api.updateItem(this.data.companyId, this.item().id, hd.edit(value)), 'Fecha guardada.');
  }

  paymentDraft(p: IncomePayment): { documentId: number | null; number: string } {
    return this.paymentDrafts()[p.index] ?? { documentId: p.document_id, number: p.document_number ?? '' };
  }

  setPaymentDraft(p: IncomePayment, patch: Partial<{ documentId: number; number: string }>): void {
    const next = { ...this.paymentDraft(p), ...patch };
    this.paymentDrafts.update((drafts) => ({ ...drafts, [p.index]: next }));
  }

  /** Mismo criterio que el servidor (TreasuryFlowRules): el documento que exige número lo pide con solo dígitos. */
  paymentError(p: IncomePayment): string | null {
    const draft = this.paymentDraft(p);
    const option = this.paymentOptions().find((o) => o.id === draft.documentId);
    return option?.requires_number && !/^\d+$/.test(draft.number.trim()) ? `${option.name}: ingrese el número de documento (solo dígitos).` : null;
  }

  savePayment(p: IncomePayment): void {
    const draft = this.paymentDraft(p);
    if (!draft.documentId || this.paymentError(p)) return;
    const number = draft.number.trim();
    this.choose({ index: p.index, chosen_payment_document_id: draft.documentId, ...(number ? { chosen_payment_document_number: number } : {}) }, 'Medio de pago guardado.');
    this.paymentDrafts.update((drafts) => {
      const rest = { ...drafts };
      delete rest[p.index];
      return rest;
    });
  }

  private choose(choice: TransferBookLineChoice, message: string, silent = false): void {
    this.run(this._api.updateItem(this.data.companyId, this.item().id, { lines: [choice] }), message, silent);
  }

  /** Vuelve a leer la fila (la sesión se reevaluó en el servidor) y avisa a la vista de trabajo. */
  private reload(): void {
    this.busy.set(true);
    this._api.listItems(this.data.companyId, this.data.sessionId, { page: 0, size: 50, search: this.voucher().number }).subscribe({
      next: (page) => {
        this.busy.set(false);
        const fresh = page.records.find((r) => r.id === this.item().id);
        if (fresh) this.item.set(fresh);
        this.data.onChanged();
      },
      error: () => this.busy.set(false),
    });
  }

  private run(obs: Observable<TransferBookItem>, message: string, silent = false): void {
    this.busy.set(true);
    obs.subscribe({
      next: (updated) => {
        this.busy.set(false);
        if (!silent) this._notification.success(message);
        this.item.set(updated);
        this.data.onChanged();
      },
      error: (err) => { this.busy.set(false); this._notification.error(err?.error?.message ?? 'No se pudo guardar el comprobante.'); },
    });
  }
}
