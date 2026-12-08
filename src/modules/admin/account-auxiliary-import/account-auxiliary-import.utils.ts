import { AccountReview, DocumentTypeCode, ForceBlockReason, MatchedAuxiliary } from '@core/models/account-auxiliary-import.model';

/** Etiqueta del tipo de documento de una ficha (03 = RUT, 04 = Pasaporte). */
export function documentLabel(type: DocumentTypeCode | null): string {
  return type === '03' ? 'RUT' : type === '04' ? 'Pasaporte' : 'Sin documento';
}

/** Criterio con que el servidor encontró la ficha que resuelve la fila. */
export function matchCriterionLabel(by: MatchedAuxiliary['by']): string {
  return by === 'code' ? 'por código SIGAD'
    : by === 'document' ? 'por documento'
    : by === 'name' ? 'por nombre'
    : by === 'resolution' ? 'por decisión de Soporte'
    : '';
}

/** Evidencia con la que se dedujo el tipo de auxiliar del archivo. */
export function detectedLabel(d: AccountReview['detected']): string {
  return d.has_rut_column
    ? `Columna Rut presente · ${d.rows_with_rut} de ${d.rows_total} filas con RUT.`
    : 'El archivo no trae columna Rut.';
}

/** Motivo por el que no se puede forzar el tipo de la cuenta; null si se puede. */
export function forceBlockLabel(reason: ForceBlockReason | null, associations: number): string | null {
  switch (reason) {
    case 'has_associations':
      return `La cuenta ya tiene ${associations} ${associations === 1 ? 'auxiliar asociado' : 'auxiliares asociados'}: no se puede cambiar su tipo.`;
    case 'master_requires':
      return 'La cuenta maestra exige un tipo de auxiliar: no se puede forzar otro.';
    case 'own_import_role':
      return 'Esta cuenta pertenece a un rol con su propia importación.';
    default:
      return null;
  }
}

/** El tipo de auxiliar como frase de un mensaje («con RUT o pasaporte»); no se pasa a minúsculas para no romper «RUT». */
export function kindPhrase(kind: 'RUT' | 'CONCEPT'): string {
  return kind === 'RUT' ? 'con RUT o pasaporte' : 'de concepto (sin RUT)';
}

/** Tipo de una ficha candidata, tal como se muestra en el diálogo de la fila. */
export function candidateKindLabel(kind: 'RUT' | 'CONCEPT'): string {
  return kind === 'RUT' ? 'Con RUT' : 'Concepto';
}
