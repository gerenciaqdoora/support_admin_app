export type AuxiliaryKindCode = 'RUT' | 'CONCEPT';

/** La sesión vigente del paso se completó con otro tipo de auxiliar: se puede (y debe) importar de nuevo el archivo. */
export interface ImportReimport { from: AuxiliaryKindCode; to: AuxiliaryKindCode; }

const KIND_LABELS: Record<AuxiliaryKindCode, string> = {
  RUT: 'auxiliar con RUT',
  CONCEPT: 'auxiliar de concepto (sin RUT)',
};

export function reimportText(reimport: ImportReimport | null | undefined): string {
  return reimport
    ? `Se importó con ${KIND_LABELS[reimport.from]}; la cuenta maestra ahora exige ${KIND_LABELS[reimport.to]}: importe de nuevo el archivo.`
    : '';
}
