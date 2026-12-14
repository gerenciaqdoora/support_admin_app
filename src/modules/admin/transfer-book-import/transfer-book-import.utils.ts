import { AuxiliarySource, TransferBookIssue } from '@core/models/transfer-book-import.model';

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const CLP = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });

/** Rótulo de cómo se encontró el auxiliar de una línea (solo código lo deja sin confirmar). */
export function sourceLabel(source: AuxiliarySource): string {
  return { code: 'Por código', rut: 'Por RUT · confirmar', name: 'Por nombre · confirmar', chosen: 'Elegido', client: 'Cliente del documento' }[source ?? ''] ?? '';
}

export function periodLabel(period: string | null | undefined): string {
  const [year, month] = (period ?? '').split('-').map(Number);

  return year && month ? `${MONTHS[month - 1]} ${year}` : '';
}

export function money(value: number): string {
  return `$${CLP.format(value)}`;
}

/** Misma franja de totales que el Portal Cliente (voucher/table): cuadrado, descuadrado o sin movimientos. */
export function balanceState(debit: number, credit: number): { kind: 'square' | 'unbalanced' | 'empty'; text: string } {
  if (debit === 0 && credit === 0) return { kind: 'empty', text: 'COMPROBANTE SIN MOVIMIENTOS' };
  if (debit === credit) return { kind: 'square', text: 'COMPROBANTE CUADRADO' };
  const side = debit > credit ? 'HABER' : 'DEBE';

  return { kind: 'unbalanced', text: `COMPROBANTE DESCUADRADO: FALTAN ${money(Math.abs(debit - credit))} PARA EL ${side}` };
}

/** Observaciones que apuntan a una línea del comprobante. */
export function issuesOfLine(issues: TransferBookIssue[], index: number): TransferBookIssue[] {
  return issues.filter((i) => (i.lines ?? []).includes(index));
}

/** Observaciones del comprobante completo (sin línea): cuadratura, fecha, tipo. */
export function wholeVoucherIssues(issues: TransferBookIssue[]): TransferBookIssue[] {
  return issues.filter((i) => (i.lines ?? []).length === 0);
}

/** Advertencias del documento completo (sin línea) que aún no se confirman: p. ej. el cliente hallado por RUT. */
export function headerWarnings(warnings: TransferBookIssue[]): TransferBookIssue[] {
  return warnings.filter((w) => (w.lines ?? []).length === 0 && !w.verified);
}
