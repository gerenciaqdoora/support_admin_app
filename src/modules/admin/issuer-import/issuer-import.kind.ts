import { RutFormatPipe } from '@core/pipes/rut-format.pipe';
import { ImportKind } from '@core/imports/import-kind';
import { SUPPLIER_ISSUE_LABELS } from '@core/imports/proveedores-v1';
import { SupplierImportItem } from '@core/models/supplier-import.model';
import { IssuerImportService } from '@core/services/issuer-import.service';
import { IssuerImportParserService } from '@core/services/issuer-import-parser.service';
import { SupplierItemDialogData, SupplierItemPanelComponent } from '../supplier-import/supplier-item-panel/supplier-item-panel.component';

const rutPipe = new RutFormatPipe();
const formatRut = (rut: string | null | undefined): string => rutPipe.transform(rut ?? '');

export const ISSUER_KIND: ImportKind = {
  key: 'issuers',
  title: 'Importar emisores',
  formatLabel: 'Formato EMISORES_V1',
  uploadTitle: 'Arrastre la planilla de emisores (.xls o .xlsx)',
  uploadAccept: '.xls,.xlsx',
  templateFileName: 'plantilla-emisores.xlsx',
  templateLinkText: 'Descargar plantilla',
  alertName: 'issuer-import',
  executeWarning: 'Agrega el rol de emisor de honorarios',
  searchLabel: 'Buscar por código, RUT o nombre',
  masterAccountLabel: 'Cuenta maestra Honorarios por Pagar',
  masterName: 'Honorarios por Pagar',
  extraMasterAccounts: [{
    categoryCode: 'RETE_2DA_CATEGORIA', path: 'extra-account/retention',
    missingNote: 'No bloquea la importación. Las boletas de honorarios con retención exigen esta cuenta.',
    hint: 'Solo se ofrecen cuentas de clase Pasivo. La cuenta queda con auxiliar con RUT, como al asignarla desde el plan de cuentas.',
  }],
  memberLabelPlural: 'emisores',
  api: IssuerImportService,
  parser: IssuerImportParserService,
  issueLabels: SUPPLIER_ISSUE_LABELS,
  bulkVerifyCodes: ['BROKEN_CHARACTERS'],
  groupDuplicateCodes: ['RUT_DUPLICATED'],
  columns: [
    { header: 'Código', widthClass: 'w-28', value: (i) => (i as SupplierImportItem).normalized.code ?? '' },
    { header: 'RUT', widthClass: 'w-36', value: (i) => formatRut((i as SupplierImportItem).normalized.rut) },
    { header: 'Nombre', value: (i) => (i as SupplierImportItem).normalized.name ?? '' },
  ],
  openItem: ({ dialog, companyId, sessionId, item, api, onChanged }) => {
    const data: SupplierItemDialogData = { companyId, sessionId, item: item as SupplierImportItem, api, onChanged };

    return dialog.open(SupplierItemPanelComponent, { panelClass: 'dialog-panel', width: '720px', maxWidth: '95vw', maxHeight: '92vh', data });
  },
};
