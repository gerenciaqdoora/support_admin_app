import { DocumentTypeCode, MatchedAuxiliary } from '@core/models/account-auxiliary-import.model';

/** Etiqueta del tipo de documento de una ficha (03 = RUT, 04 = Pasaporte). */
export function documentLabel(type: DocumentTypeCode | null): string {
  return type === '03' ? 'RUT' : type === '04' ? 'Pasaporte' : 'Sin documento';
}

/** Criterio con que el servidor encontró la ficha que resuelve la fila. */
export function matchCriterionLabel(by: MatchedAuxiliary['by']): string {
  return by === 'code' ? 'por código SIGAD' : by === 'document' ? 'por documento' : by === 'name' ? 'por nombre' : '';
}
