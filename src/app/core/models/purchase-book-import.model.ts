import { NormalizedTransferVoucher, TransferBookItem, TransferBookItemEdit } from './transfer-book-import.model';

/** De dónde salió la fecha de emisión: el libro de compras oficial, la fecha contable (supuesta) o Soporte. */
export type EmissionSource = 'book' | 'assumed' | 'chosen';

/** Totales de la compra que se creará (los calcula el servidor desde los valores del documento y el asiento). */
export interface PurchaseDocumentSummary {
  document_code: string | null; document_id: number | null; provider_id: number | null; provider_name: string | null;
  net: number; exempt: number; vat: number; other_tax: number; expense: number; total: number; fixed_asset: boolean; affected_exempt: boolean;
  description: string; emission_date: string | null; emission_source: EmissionSource | null;
}

/** Documento de compra normalizado: el del libro de traspasos más folio, proveedor, valores y emisión. */
export interface NormalizedPurchaseDocument extends NormalizedTransferVoucher {
  document_number: string | null; provider_rut: string | null; provider_name: string | null;
  emission_date: string | null; emission_source: 'book' | 'assumed'; chosen_emission_date?: string | null;
  values: { exempt: number; affected: number; proportional: number; affected_exempt: number };
  purchase?: PurchaseDocumentSummary;
}

/** Una fila del paso 10: un documento de compra con su asiento. */
export type PurchaseBookItem = Omit<TransferBookItem, 'normalized' | 'result'> & {
  normalized: NormalizedPurchaseDocument;
  result: { voucher_id: string; voucher_year: number; folio: string | null; purchase_id?: number } | null;
};

/** Edición de una fila de compras: decisiones por línea y, aparte, la fecha de emisión elegida. */
export interface PurchaseBookItemEdit extends TransferBookItemEdit { chosen_emission_date?: string; }
