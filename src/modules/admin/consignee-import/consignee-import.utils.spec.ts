import { STALL_MS, apiErrorMessage, cancelDiscardMessage, detectedText, itemProblems, chunkRows, formatElapsed, closeDiscardMessage, finalizeRemainingText, isStalled, pendingRowsCount, retryFailedMessage, reviewAlertText, runProgress, skipConfirmMessage, statusLabel, totalOpen } from './consignee-import.utils';

describe('consignee-import.utils', () => {
  it('una fila tocada por una persona y aún bloqueada está «En revisión», no «Editada»', () => {
    expect(statusLabel('edited')).toBe('En revisión');
  });

  it('separa errores (bloquean) de advertencias sin verificar; las verificadas no se muestran', () => {
    const labels = { ITEMS_MISSING: 'Sin ítems', CLARIFICATION: 'Con aclaración: confirmar', STORAGE_WITHOUT_CODE: 'Almacenista sin código: confirmar' };
    const item = {
      errors: [{ code: 'ITEMS_MISSING' }],
      warnings: [{ code: 'CLARIFICATION', verified: false }, { code: 'STORAGE_WITHOUT_CODE', verified: true }],
      failure_message: null,
    };
    expect(itemProblems(item, labels)).toEqual([
      { label: 'Sin ítems', level: 'error' },
      { label: 'Con aclaración: confirmar', level: 'warning' },
    ]);
    expect(itemProblems({ errors: [], warnings: [], failure_message: 'Error inesperado al importar la DIN.' }, labels))
      .toEqual([{ label: 'Error inesperado al importar la DIN.', level: 'error' }]);
  });

  it('el aviso de un error de validación de la API trae el detalle', () => {
    const err = { error: { message: 'Error de validación', errors: { rows: ['El campo rows no debe tener más de 100 elementos.'], file: ['El archivo es obligatorio.', 'El archivo es obligatorio.'] } } };
    expect(apiErrorMessage(err, 'No se pudo')).toBe('Error de validación: El campo rows no debe tener más de 100 elementos. El archivo es obligatorio.');
    expect(apiErrorMessage({ error: { message: 'El mes ya tiene una sesión.' } }, 'No se pudo')).toBe('El mes ya tiene una sesión.');
    expect(apiErrorMessage(null, 'No se pudo crear la sesión.')).toBe('No se pudo crear la sesión.');
  });

  it('el conteo de lo detectado concuerda en género con el documento', () => {
    expect(detectedText(280, { periodStep: true, memberLabelPlural: 'DIN', memberFeminine: true })).toBe('280 DIN detectadas');
    expect(detectedText(12, { periodStep: true })).toBe('12 comprobantes detectados');
    expect(detectedText(5, {})).toBe('5 filas detectadas');
  });

  it('divide las filas en lotes de 500', () => {
    const rows = Array.from({ length: 1201 }, (_, i) => ({ row_number: i + 4, columns: {} }));
    expect(chunkRows(rows, 500).map((c) => c.length)).toEqual([500, 500, 201]);
  });

  it('suma las filas que aún no terminan y traduce estados', () => {
    expect(totalOpen({ pending: 3, edited: 1, ready: 2, failed: 1, imported: 9, skipped: 4 })).toBe(7);
    expect(statusLabel('failed')).toBe('Fallida');
  });

  it('calcula el avance de esta ejecución y no cuenta lo anterior', () => {
    expect(runProgress({ imported: 70, failed: 2, ready: 28 }, { imported: 0, failed: 0 }))
      .toEqual({ imported: 70, failed: 2, remaining: 28, done: 72, total: 100, percent: 72 });
    expect(runProgress({ imported: 40, failed: 3, ready: 10 }, { imported: 10, failed: 1 }))
      .toEqual({ imported: 30, failed: 2, remaining: 10, done: 32, total: 42, percent: 76 });
  });

  it('el avance parte en 0, llega a 100 y nunca es negativo ni divide por cero', () => {
    expect(runProgress({ ready: 100 }, { imported: 0, failed: 0 }).percent).toBe(0);
    expect(runProgress({ imported: 5, ready: 0 }, { imported: 0, failed: 0 }).percent).toBe(100);
    expect(runProgress({}, { imported: 0, failed: 0 })).toEqual({ imported: 0, failed: 0, remaining: 0, done: 0, total: 0, percent: 0 });
    expect(runProgress({ imported: 1 }, { imported: 5, failed: 0 }).imported).toBe(0);
  });

  it('formatea el tiempo transcurrido como mm:ss y h:mm:ss', () => {
    expect(formatElapsed(0)).toBe('00:00');
    expect(formatElapsed(42_000)).toBe('00:42');
    expect(formatElapsed(125_000)).toBe('02:05');
    expect(formatElapsed(3_725_000)).toBe('1:02:05');
    expect(formatElapsed(-500)).toBe('00:00');
  });

  it('detecta un conteo estancado según el límite', () => {
    expect(isStalled(1_000, 1_000 + STALL_MS - 1, STALL_MS)).toBe(false);
    expect(isStalled(1_000, 1_000 + STALL_MS, STALL_MS)).toBe(true);
    expect(STALL_MS).toBe(45_000);
  });
});

describe('retryFailedMessage', () => {
  it('todas listas', () => {
    expect(retryFailedMessage({ retried: 600, ready: 600, still_blocked: 0 })).toBe('600 filas listas para ejecutar.');
  });

  it('algunas requieren revisión', () => {
    expect(retryFailedMessage({ retried: 600, ready: 580, still_blocked: 20 })).toBe('580 filas listas para ejecutar; 20 requieren revisión.');
  });

  it('ninguna fallida', () => {
    expect(retryFailedMessage({ retried: 0, ready: 0, still_blocked: 0 })).toBe('No había filas fallidas para reintentar.');
  });
});

describe('finalizeRemainingText', () => {
  it('lista lo que queda por retomar, incluidas las omitidas', () => {
    expect(finalizeRemainingText({ pending: 110, edited: 11, skipped: 6, imported: 2799 })).toBe('110 pendientes, 11 en revisión, 6 omitidas');
  });

  it('devuelve vacío cuando todo quedó importado', () => {
    expect(finalizeRemainingText({ imported: 5 })).toBe('');
  });

  it('incluye listas y fallidas', () => {
    expect(finalizeRemainingText({ ready: 3, failed: 2 })).toBe('3 listas, 2 fallidas');
  });
});

describe('pendingRowsCount', () => {
  it('suma todo lo que no está importado', () => {
    expect(pendingRowsCount({ pending: 2, ready: 1, skipped: 3, imported: 9 })).toBe(6);
  });
});

describe('skipConfirmMessage', () => {
  it('con problema filtrado', () => {
    expect(skipConfirmMessage(40, 'Correo inválido'))
      .toBe('Se omitirán 40 filas (problema: Correo inválido). No se importarán, pero podrá restaurarlas una a una antes de finalizar la sesión.');
  });

  it('sin filtro de problema', () => {
    expect(skipConfirmMessage(156, null))
      .toBe('Se omitirán 156 filas. No se importarán, pero podrá restaurarlas una a una antes de finalizar la sesión.');
  });
});

describe('reviewAlertText', () => {
  it('indica los días sin actividad', () => {
    expect(reviewAlertText(200)).toBe('Sin actividad hace 200 días. Revise la sesión: reanúdela o ciérrela definitivamente.');
  });

  it('usa el singular', () => {
    expect(reviewAlertText(1)).toBe('Sin actividad hace 1 día. Revise la sesión: reanúdela o ciérrela definitivamente.');
  });
});

describe('closeDiscardMessage', () => {
  it('detalla lo que se descarta y que queda en el respaldo', () => {
    expect(closeDiscardMessage({ pending: 110, edited: 11, skipped: 6, imported: 2799 }))
      .toBe('Se descartarán 110 pendientes, 11 en revisión, 6 omitidas. En el respaldo solo quedan su número de fila y el motivo, sin RUT ni nombres, y la sesión no se podrá reanudar.');
  });
});

describe('cancelDiscardMessage', () => {
  it('detalla el archivo, las filas y los respaldos que se eliminan', () => {
    expect(cancelDiscardMessage('prov.xlsx', { ready: 6, pending: 2 }))
      .toBe('Se eliminarán definitivamente el archivo «prov.xlsx», las 8 filas cargadas, los respaldos y el registro de esta sesión. No se podrá recuperar nada y habrá que volver a cargar el archivo.');
  });
});
