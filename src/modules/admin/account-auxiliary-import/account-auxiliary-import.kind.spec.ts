import { ACCOUNT_AUXILIARY_KIND } from './account-auxiliary-import.kind';

describe('ACCOUNT_AUXILIARY_KIND', () => {
  it('declara el paso de verificación y verifica en bloque la creación de fichas', () => {
    expect(ACCOUNT_AUXILIARY_KIND.accountReviewStep).toBe(true);
    expect(ACCOUNT_AUXILIARY_KIND.bulkVerifyCodes).toEqual(['BROKEN_CHARACTERS', 'AUXILIARY_TO_CREATE']);
    expect(ACCOUNT_AUXILIARY_KIND.columns.map((c) => c.header)).toEqual(['Código', 'Documento', 'Nombre']);
  });

  it('el texto de la confirmación en bloque resume lo que se creará', () => {
    const items = [{
      warnings: [{ code: 'AUXILIARY_TO_CREATE', verified: false, suggested: 'RUT 12345678-5 · JUAN PEREZ · persona natural' }],
    }] as never[];

    const confirm = ACCOUNT_AUXILIARY_KIND.bulkVerifyConfirm?.['AUXILIARY_TO_CREATE']?.(items);

    expect(confirm?.title).toBe('¿Crear las fichas básicas?');
    expect(confirm?.message).toContain('1 fichas básicas, sin roles');
    expect(confirm?.message).toContain('JUAN PEREZ');
  });

  it('muestra el pasaporte con su etiqueta y el RUT con formato', () => {
    const column = ACCOUNT_AUXILIARY_KIND.columns[1];
    const pasaporte = { normalized: { rut: 'AB123456', document_type: '04' } } as never;
    const rut = { normalized: { rut: '123456785', document_type: '03' } } as never;
    const vacio = { normalized: { rut: null, document_type: null } } as never;

    expect(column.value(pasaporte)).toBe('Pasaporte AB123456');
    expect(column.value(rut)).toContain('12.345.678');
    expect(column.value(vacio)).toBe('');
  });

  it('muestra el documento de la ficha encontrada cuando el archivo no trae RUT', () => {
    const column = ACCOUNT_AUXILIARY_KIND.columns[1];
    const porNombre = { normalized: { rut: null, document_type: null, matched: { id: 5, by: 'name', name: 'ACOSTA Y AGUAYO S.A.', document_type: '03', rut: '123456785' } } } as never;
    const pasaporte = { normalized: { rut: null, document_type: null, matched: { id: 6, by: 'code', name: 'X', document_type: '04', rut: 'AB123456' } } } as never;
    const propio = { normalized: { rut: '111111111', document_type: '03', matched: { id: 5, by: 'document', name: 'X', document_type: '03', rut: '123456785' } } } as never;
    const sinRut = { normalized: { rut: null, document_type: null, matched: { id: 7, by: 'code', name: 'CONCEPTO', document_type: null, rut: null } } } as never;

    expect(column.value(porNombre)).toContain('12.345.678');
    expect(column.value(pasaporte)).toBe('Pasaporte AB123456');
    expect(column.value(propio)).toContain('11.111.111');
    expect(column.value(sinRut)).toBe('');
  });
});
