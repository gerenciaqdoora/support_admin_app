import { NormalizedTransferVoucher, TransferBookItem } from './transfer-book-import.model';

/** Totales de la venta que se creará (los calcula el servidor desde las líneas). */
export interface SaleDocumentSummary {
  document_code: string | null; document_id: number | null; client_id: number | null; client_name: string | null;
  net: number; exempt: number; vat: number; total: number;
}

/** Documento de venta normalizado: el del libro de traspasos más el cliente de la cabecera y los totales de la venta. */
export interface NormalizedSaleDocument extends NormalizedTransferVoucher {
  client_rut: string | null; client_name: string | null; sale?: SaleDocumentSummary;
}

/** Una fila del paso 9: un documento de venta con su asiento. */
export type SaleBookItem = Omit<TransferBookItem, 'normalized' | 'result'> & {
  normalized: NormalizedSaleDocument;
  result: { voucher_id: string; voucher_year: number; folio: string | null; sale_id?: number } | null;
};
