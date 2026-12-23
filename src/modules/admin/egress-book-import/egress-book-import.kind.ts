import { EGRESS_BOOK_ISSUE_LABELS, SIGAD_LIBRO_EGRESOS_V1 } from '@core/imports/sigad-libro-egresos-v1';
import { EgressBookImportService } from '@core/services/egress-book-import.service';
import { EgressBookParserService } from '@core/services/egress-book-parser.service';
import { sigadTreasuryKind } from '../income-book-import/sigad-treasury-kind';

/** Paso 13: Libro de Egresos de SIGAD. Una fila por documento; una sesión por mes. */
export const EGRESS_BOOK_KIND = sigadTreasuryKind({
  key: 'egress-book', sigadType: 'TCE', bookName: 'Libro de Egresos', formatCode: SIGAD_LIBRO_EGRESOS_V1.code, filePrefix: 'LE',
  alertName: 'egress-book-import', templateFileName: 'plantilla-libro-egresos.xlsx', issueLabels: EGRESS_BOOK_ISSUE_LABELS,
  oppositeCode: 'BANK_DEBIT',
  oppositeConfirm: { what: 'la caja o el banco al Debe (se importan como ingreso de Tesorería)', confirmText: 'Confirmar ingresos', label: 'Confirmar todos los ingresos de este filtro' },
  pendingNote: 'Traspaso de fondos entre cuentas de caja o banco, o reclasificación sin caja ni banco: queda fuera hasta que el auditor decida su tratamiento (revise también que la cuenta de banco o caja esté configurada para Tesorería).',
  api: EgressBookImportService, parser: EgressBookParserService,
});
