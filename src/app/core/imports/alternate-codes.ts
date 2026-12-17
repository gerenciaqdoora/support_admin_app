import { AlternateHint, AlternateTargetInfo, ImportResolution, RememberablePair } from '../models/import-alternate.model';

/** Textos cortos de los códigos de «misma ficha» (se suman a los issueLabels de cada importación). */
export const ALTERNATE_ISSUE_LABELS: Record<string, string> = {
  ALTERNATE_CODE: 'Código alternativo',
  ALREADY_HAS_CODE: 'La ficha ya tiene el código',
  SIMILAR_NAME: 'Nombre parecido',
  ALTERNATE_KIND_MISMATCH: 'Destino de otro tipo',
  ALTERNATE_CHAIN: 'Alternativa encadenada',
  ALTERNATE_TARGET_BLOCKED: 'Principal con problemas',
};

export const sameAsRow = (itemId: number): ImportResolution => ({ type: 'same_as', target: 'row', item_id: itemId });
export const sameAsAuxiliary = (auxiliaryId: number): ImportResolution => ({ type: 'same_as', target: 'auxiliary', auxiliary_id: auxiliaryId });

export function isAlternate(normalized: { resolution?: ImportResolution | null } | null | undefined): boolean {
  return normalized?.resolution?.type === 'same_as';
}

export function alternateInfoOf(infos: { code: string; target?: AlternateTargetInfo }[] | null | undefined): AlternateTargetInfo | null {
  return infos?.find((i) => i.code === 'ALTERNATE_CODE')?.target ?? null;
}

export function alternateHintOf(errors: { code: string; alternate?: AlternateHint }[] | null | undefined): AlternateHint | null {
  return errors?.find((e) => !!e.alternate)?.alternate ?? null;
}

export function rememberableOf(issue: { code?: string; rememberable?: RememberablePair } | null | undefined): RememberablePair | null {
  return issue?.rememberable ?? null;
}
