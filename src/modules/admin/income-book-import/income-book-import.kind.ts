import { INCOME_BOOK_ISSUE_LABELS, SIGAD_LIBRO_INGRESOS_V1 } from '@core/imports/sigad-libro-ingresos-v1';
import { IncomeBookImportService } from '@core/services/income-book-import.service';
import { IncomeBookParserService } from '@core/services/income-book-parser.service';
import { sigadTreasuryKind } from './sigad-treasury-kind';

/** Paso 12: Libro de Ingresos de SIGAD. Una fila por documento; una sesión por mes. */
export const INCOME_BOOK_KIND = sigadTreasuryKind({
  key: 'income-book', sigadType: 'TCI', bookName: 'Libro de Ingresos', formatCode: SIGAD_LIBRO_INGRESOS_V1.code, filePrefix: 'LI',
  alertName: 'income-book-import', templateFileName: 'plantilla-libro-ingresos.xlsx', issueLabels: INCOME_BOOK_ISSUE_LABELS,
  oppositeCode: 'BANK_CREDIT',
  oppositeConfirm: { what: 'la caja o el banco al Haber (se importan como egreso de Tesorería)', confirmText: 'Confirmar egresos', label: 'Confirmar todos los egresos de este filtro' },
  pendingNote: 'Traspaso de fondos entre cuentas de caja o banco: queda fuera hasta que el auditor decida su tratamiento.',
  api: IncomeBookImportService, parser: IncomeBookParserService,
});
