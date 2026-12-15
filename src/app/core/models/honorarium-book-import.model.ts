import { NormalizedTransferVoucher, TransferBookItem, TransferBookItemEdit } from './transfer-book-import.model';

/** De dónde salió la fecha de emisión: la del libro (supuesta, el libro no trae otra) o la que Soporte corrigió. */
export type HonorariumEmissionSource = 'assumed' | 'chosen';

/** Totales de la boleta que se creará (los calcula el servidor desde el asiento: la retención no se recalcula). */
export interface HonorariumDocumentSummary {
  document_code: string | null; document_id: number | null; issuer_id: number | null; issuer_name: string | null;
  gross: number; retention: number; net: number; rete_rate: number;
  description: string; emission_date: string | null; emission_source: HonorariumEmissionSource | null;
}

/** Documento de honorarios normalizado: el del libro de traspasos más folio, prestador y la emisión elegida. */
export interface NormalizedHonorariumDocument extends NormalizedTransferVoucher {
  document_number: string | null; issuer_rut: string | null; issuer_name: string | null; issuer_code: string | null;
  chosen_emission_date?: string | null;
  slip?: HonorariumDocumentSummary;
}

/** Una fila del paso 11: una boleta de honorarios con su asiento. */
export type HonorariumBookItem = Omit<TransferBookItem, 'normalized' | 'result'> & {
  normalized: NormalizedHonorariumDocument;
  result: { voucher_id: string; voucher_year: number; folio: string | null; slip_id?: number } | null;
};

/** Edición de una fila de honorarios: decisiones por línea y, aparte, la fecha de emisión elegida. */
export interface HonorariumBookItemEdit extends TransferBookItemEdit { chosen_emission_date?: string; }
