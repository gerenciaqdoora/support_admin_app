import { ImportKind } from '@core/imports/import-kind';
import { TransferBookImportService } from '@core/services/transfer-book-import.service';
import { SigadCodesPanelComponent } from './sigad-codes-panel.component';

/** Acción de cabecera común a los seis libros SIGAD: el panel de códigos por resolver y recordados. */
export const SIGAD_CODES_ACTION: NonNullable<ImportKind['headerActions']>[number] = {
  label: 'Códigos SIGAD',
  open: ({ dialog, companyId, sessionId, api, onChanged }) => dialog.open(SigadCodesPanelComponent, {
    panelClass: 'dialog-panel', width: '1000px', maxWidth: '96vw', maxHeight: '92vh',
    data: { companyId, sessionId, api: api as TransferBookImportService, onChanged },
  }),
};
