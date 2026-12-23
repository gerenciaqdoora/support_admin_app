import { ALTERNATE_ISSUE_LABELS } from './alternate-codes';
import { normalizeHeader } from './sigad-clientes-v1';

/** Formato del archivo de SIGAD por cuenta mayor. Espejo de qdoora-api/app/Support/Imports/AccountAuxiliariesV1.php. */
export const CUENTA_AUXILIARES_V1 = {
  code: 'CUENTA_AUXILIARES_V1',
  /** Encabezado esperado (ya normalizado) de cada columna. `rut` es opcional. */
  headers: { code: 'CODIGO', name: 'DESCRIPCION', rut: 'RUT' } as Record<string, string>,
  required: ['code', 'name'],
  labels: { code: 'Código', name: 'Descripción', rut: 'Rut' } as Record<string, string>,
} as const;

/** Etiquetas en español de los códigos de problema que entrega el backend. */
export const ACCOUNT_AUXILIARY_ISSUE_LABELS: Record<string, string> = {
  CODE_REQUIRED: 'Falta código', CODE_TOO_LONG: 'Código muy largo', NAME_REQUIRED: 'Falta nombre', NAME_TOO_LONG: 'Nombre muy largo',
  RUT_REQUIRED: 'Falta RUT o pasaporte', RUT_INVALID: 'RUT inválido', CODE_DUPLICATED: 'Código repetido', DOCUMENT_DUPLICATED: 'Documento repetido',
  NAME_DUPLICATED: 'Nombre repetido', NAME_EXISTS_WITH_RUT: 'Nombre de un auxiliar con RUT', NAME_AMBIGUOUS: 'Nombre ambiguo',
  AUX_KIND_MISMATCH: 'Tipo de auxiliar distinto', AUX_HAS_OTHER_CODE: 'Auxiliar con otro código', CODE_RUT_MISMATCH: 'Código y documento no coinciden',
  AUXILIARY_NOT_FOUND: 'Auxiliar no encontrado', NAME_MATCH_NOT_ENABLED: 'Cruce por nombre sin habilitar',
  AUXILIARY_TO_CREATE: 'Por crear: confirme', NAME_DIFFERS: 'Nombre distinto', BROKEN_CHARACTERS: 'Caracteres corregidos',
  CONCEPT_EXISTS: 'Ya existe: confirme', HOMONYM_CREATED: 'Homónimo: confirme',
  ...ALTERNATE_ISSUE_LABELS,
};

export { normalizeHeader };
