import { NormalizedTransferVoucher, TransferBookItem } from './transfer-book-import.model';

/** Medio de pago de una línea de caja o banco (por defecto el documento de sistema «Importado SIGAD»). */
export interface IncomePayment {
  index: number; account_display: string; amount: number; treasury: 'bank' | 'cash';
  document_id: number | null; document_name: string | null; document_number: string | null;
}

/** Línea de contrapartida de la operación: modo de Tesorería y lado si va contra el normal. */
export interface IncomeApplication { index: number; flow: 'PROVISION' | 'MANUAL' | 'DIRECTO' | 'DESEMBOLSO'; side: 'debit' | 'credit' | null; amount: number; }

/** Plan de Tesorería que calcula el servidor: I (ingreso) o E (egreso, banco al Haber). */
export interface IncomeTreasuryPlan { type: 'I' | 'E'; net: number; payments: IncomePayment[]; applications: IncomeApplication[]; }

export interface NormalizedIncomeDocument extends NormalizedTransferVoucher { treasury?: IncomeTreasuryPlan | null; }

/** Una fila del paso 12: un documento con su asiento y su plan de Tesorería. */
export type IncomeBookItem = Omit<TransferBookItem, 'normalized' | 'result'> & {
  normalized: NormalizedIncomeDocument;
  result: { voucher_id: string; voucher_year: number; folio: string | null; operation_id?: number } | null;
};

/** Documento elegible como medio de pago (`system`: el de sistema «Importado SIGAD»). */
export interface PaymentDocumentOption { id: number; name: string; requires_number: boolean; system: boolean; }
