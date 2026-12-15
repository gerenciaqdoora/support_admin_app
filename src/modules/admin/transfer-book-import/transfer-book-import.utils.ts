import { AuxiliarySource, TransferBookIssue, TransferBookLine } from '@core/models/transfer-book-import.model';

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const CLP = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });

/** Rótulo de cómo se encontró el auxiliar de una línea (solo código lo deja sin confirmar). */
export function sourceLabel(source: AuxiliarySource): string {
  return { code: 'Por código', rut: 'Por RUT · confirmar', name: 'Por nombre · confirmar', chosen: 'Elegido', client: 'Cliente del documento', provider: 'Proveedor del documento' }[source ?? ''] ?? '';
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

export type LineCell = 'account' | 'auxiliary' | 'cost_center' | 'document_number' | 'dispatch' | 'amount';

const KIND_TEXT: Record<string, string> = { NONE: 'no trabaja con auxiliar', RUT: 'trabaja con auxiliar con RUT o pasaporte', CONCEPT: 'trabaja con auxiliar de concepto (sin RUT)' };

/** De dónde sale lo que se ve en una casilla del asiento y qué regla la dejó así (texto del tooltip; sin nombres de terceros más allá de la propia línea). */
export function cellExplanation(line: TransferBookLine, cell: LineCell, ctx: { costCenterEnabled?: boolean } = {}): string {
  const kind = line.account_kind ? KIND_TEXT[line.account_kind] : null;
  switch (cell) {
    case 'account':
      return [
        `Viene de «Cód. Cuenta» del archivo (${line.account_code}); se muestra con el largo de subcuenta.`,
        kind ? `Hoy la cuenta ${kind}.` : 'La cuenta no existe en el plan de la empresa.',
        line.dispatch_required ? 'Exige número de despacho.' : null,
      ].filter(Boolean).join('\n');
    case 'auxiliary':
      return auxiliaryExplanation(line, kind);
    case 'cost_center':
      if (line.cost_center_name) return `Centro de costo «${line.cost_center_name}»: el del archivo existe en la empresa y la cuenta es de resultado.`;
      if (line.cost_center) return ctx.costCenterEnabled === false
        ? 'El archivo trae centro de costo, pero la empresa no trabaja con centros de costo: no se registra.'
        : 'El archivo trae centro de costo, pero no se registra en esta cuenta (solo las cuentas de resultado lo usan).';
      return line.account_result ? 'La cuenta es de resultado: si la empresa usa centros de costo, es obligatorio.' : 'Sin centro de costo: la cuenta no es de resultado, no lo exige.';
    case 'document_number':
      return line.document_number ? 'Viene de «Nro Docto.» del archivo y se guarda en el movimiento.' : 'El archivo no trae número de documento en esta línea.';
    case 'dispatch':
      return line.dispatch
        ? 'Viene de «Despacho» del archivo. Solo se guarda si es distinto de cero.'
        : `El archivo no trae despacho (o trae 0, que no se guarda).${line.dispatch_required ? ' La cuenta lo exige.' : ''}`;
    case 'amount':
      return 'Viene de «Debe» o «Haber» del archivo. Cada línea lleva un solo monto y el comprobante debe cuadrar: Debe = Haber.';
  }
}

function auxiliaryExplanation(line: TransferBookLine, kind: string | null): string {
  const account = kind ? `La cuenta ${kind}.` : '';
  switch (line.auxiliary_source) {
    case 'code':
      return [
        `Por código: el archivo trae CodAnálisis «${line.analysis_code ?? ''}» y, en la cuenta ${line.account_display}, ese código SIGAD pertenece a este auxiliar.`,
        'Es la coincidencia más segura (el código vale por cuenta), por eso no pide confirmación.',
        account, 'El auxiliar es del tipo que exige la cuenta y está asociado a ella.',
      ].filter(Boolean).join('\n');
    case 'rut':
      return `Por RUT: el CodAnálisis no resolvió y se halló una ficha con el RUT del archivo (${line.rut ?? ''}). Hay que confirmarlo.\n${account}`;
    case 'name':
      return `Por nombre: ni el código ni el RUT resolvieron; coincide el nombre del archivo con una sola ficha. Hay que confirmarlo.\n${account}`;
    case 'chosen':
      return `Elegido por Soporte para esta línea.\n${account}`;
    case 'client':
      return 'Es el cliente del documento: lo fija la cabecera, no cada línea.';
    case 'provider':
      return 'Es el proveedor del documento: lo fija la cabecera, no cada línea.';
    default:
      return line.account_kind === 'NONE'
        ? 'La cuenta no trabaja con auxiliar, así que la línea se importa sin auxiliar (aunque el archivo traiga uno).'
        : `Sin auxiliar todavía. ${account} Hay que elegir uno del tipo exigido y asociado a la cuenta.`;
  }
}

/** Qué significa cada dato de la cabecera. */
export const HEADER_HELP = {
  folio: 'El folio general de QdoorA se asigna al ejecutar, según la fecha del comprobante.',
  external: 'Número que trae SIGAD (tipo + número). Es único por empresa: impide importar el mismo comprobante dos veces.',
  imported: 'Queda marcado como importado de SIGAD: no se puede editar ni eliminar; una corrección se registra con una reversa.',
  balance: 'Suma del Debe y del Haber de las líneas del archivo. Si no cuadran no se puede importar.',
};
