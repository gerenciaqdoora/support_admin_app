import { ImportItemStatus, RetryFailedResult } from '@core/models/consignee-import.model';

export const BATCH_SIZE = 500;
export const POLL_MS = 3000;

export function chunkRows<T>(rows: T[], size = BATCH_SIZE): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < rows.length; i += size) chunks.push(rows.slice(i, i + size));
  return chunks;
}

const LABELS: Record<ImportItemStatus, string> = {
  pending: 'Con problemas', edited: 'En revisión', ready: 'Lista', skipped: 'Omitida', imported: 'Importada', failed: 'Fallida',
};

export function statusLabel(status: ImportItemStatus): string {
  return LABELS[status];
}

/** Un problema de la fila: los errores bloquean; las advertencias sin verificar se confirman. */
export interface ItemProblem { label: string; level: 'error' | 'warning'; }

/** Errores primero y luego advertencias sin verificar; sin ninguno, el motivo del fallo al ejecutar. */
export function itemProblems(
  item: { errors: { code: string }[]; warnings: { code: string; verified?: boolean }[]; failure_message?: string | null },
  labels: Record<string, string>,
): ItemProblem[] {
  const problems: ItemProblem[] = [
    ...item.errors.map((e) => ({ label: labels[e.code] ?? e.code, level: 'error' as const })),
    ...item.warnings.filter((w) => !w.verified).map((w) => ({ label: labels[w.code] ?? w.code, level: 'warning' as const })),
  ];
  return problems.length || !item.failure_message ? problems : [{ label: item.failure_message, level: 'error' }];
}

/** Mensaje de un error de la API; si es de validación (422), agrega el detalle de cada campo sin repetir. */
export function apiErrorMessage(err: unknown, fallback: string): string {
  const body = (err as { error?: { message?: string; errors?: Record<string, string[] | string> } } | null)?.error;
  const message = body?.message ?? fallback;
  const details = [...new Set(Object.values(body?.errors ?? {}).flat().filter((m): m is string => !!m))];
  return details.length ? `${message}: ${details.join(' ')}` : message;
}

/** «280 DIN detectadas», «12 comprobantes detectados» o «5 filas detectadas». */
export function detectedText(count: number, kind: { periodStep?: boolean; memberLabelPlural?: string; memberFeminine?: boolean }): string {
  if (!kind.periodStep) return `${count} filas detectadas`;
  return `${count} ${kind.memberLabelPlural ?? 'comprobantes'} ${kind.memberFeminine ? 'detectadas' : 'detectados'}`;
}

export function totalOpen(counts: Partial<Record<ImportItemStatus, number>>): number {
  return (['pending', 'edited', 'ready', 'failed'] as ImportItemStatus[]).reduce((sum, s) => sum + (counts[s] ?? 0), 0);
}

/** Si el conteo de filas procesadas no cambia por este tiempo se avisa que el proceso podría estar detenido. */
export const STALL_MS = 45_000;

export interface RunBase { imported: number; failed: number; }

export interface RunProgress {
  imported: number; failed: number; remaining: number; done: number; total: number; percent: number;
}

/** Avance de ESTA ejecución: descuenta lo ya cerrado al empezar (`base`) y toma `ready` como lo que falta. */
export function runProgress(counts: Partial<Record<ImportItemStatus, number>>, base: RunBase): RunProgress {
  const imported = Math.max(0, (counts.imported ?? 0) - base.imported);
  const failed = Math.max(0, (counts.failed ?? 0) - base.failed);
  const remaining = counts.ready ?? 0;
  const done = imported + failed;
  const total = done + remaining;

  return { imported, failed, remaining, done, total, percent: total ? Math.min(100, Math.round((done / total) * 100)) : 0 };
}

export function formatElapsed(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number): string => String(n).padStart(2, '0');

  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function isStalled(lastChangeMs: number, nowMs: number, limitMs: number): boolean {
  return nowMs - lastChangeMs >= limitMs;
}

export function retryFailedMessage(r: RetryFailedResult): string {
  if (r.retried === 0) return 'No había filas fallidas para reintentar.';

  return r.still_blocked === 0
    ? `${r.ready} filas listas para ejecutar.`
    : `${r.ready} filas listas para ejecutar; ${r.still_blocked} requieren revisión.`;
}

/** Lo que queda para retomar al finalizar la sesión, en texto (vacío = todo importado). */
export function finalizeRemainingText(counts: Partial<Record<ImportItemStatus, number>>): string {
  const parts: [number, string][] = [
    [counts.pending ?? 0, 'pendientes'], [counts.edited ?? 0, 'en revisión'], [counts.ready ?? 0, 'listas'],
    [counts.failed ?? 0, 'fallidas'], [counts.skipped ?? 0, 'omitidas'],
  ];

  return parts.filter(([n]) => n > 0).map(([n, label]) => `${n} ${label}`).join(', ');
}

/** Filas de la sesión que no están importadas. */
export function pendingRowsCount(counts: Partial<Record<ImportItemStatus, number>>): number {
  return Object.entries(counts).filter(([status]) => status !== 'imported').reduce((sum, [, n]) => sum + (n ?? 0), 0);
}

/** Alerta de una sesión pausada que superó el plazo de revisión. */
export function reviewAlertText(days: number): string {
  return `Sin actividad hace ${days} ${days === 1 ? 'día' : 'días'}. Revise la sesión: reanúdela o ciérrela definitivamente.`;
}

/** Texto de confirmación de «Cerrar definitivamente»: lo que se descarta de la base (queda en el respaldo). */
export function closeDiscardMessage(counts: Partial<Record<ImportItemStatus, number>>): string {
  return `Se descartarán ${finalizeRemainingText(counts)}. En el respaldo solo quedan su número de fila y el motivo, sin RUT ni nombres, y la sesión no se podrá reanudar.`;
}

/** Texto de confirmación de «Cancelar sesión»: todo lo que se elimina, sin importar si hay filas cargadas o no. */
export function cancelDiscardMessage(fileName: string, counts: Partial<Record<ImportItemStatus, number>>): string {
  const rows = Object.values(counts).reduce((sum, n) => sum + (n ?? 0), 0);
  const loaded = rows > 0 ? `las ${rows} filas cargadas, ` : '';

  return `Se eliminarán definitivamente el archivo «${fileName}», ${loaded}los respaldos y el registro de esta sesión. No se podrá recuperar nada y habrá que volver a cargar el archivo.`;
}

export function skipConfirmMessage(total: number, issueLabel: string | null): string {
  const scope = issueLabel ? ` (problema: ${issueLabel})` : '';

  return `Se omitirán ${total} filas${scope}. No se importarán, pero podrá restaurarlas una a una antes de finalizar la sesión.`;
}
