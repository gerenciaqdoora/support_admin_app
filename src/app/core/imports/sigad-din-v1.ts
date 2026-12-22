/** DIN de SIGAD: datos generales (una fila por DIN) e ítems (una fila por ítem). Espejo de qdoora-api/app/Support/Imports/DinSigadV1.php. */
export const SIGAD_DIN_V1 = {
  code: 'SIGAD_DIN_V1',
  /** Clave interna => encabezado del archivo de datos generales, ya normalizado (normalizeHeader). */
  general: {
    despacho: 'DESPACHO', nro_aceptacion: 'NRO ACEPTACION', fecha_aceptacion: 'FECHA ACEPTACION', fecha_pago: 'FECHA PAGO GCP ADNRO',
    numero_encriptado: 'NUMERO ENCRIPTADO', tipo_formulario: 'TIPO FORMULARIO', fecha_venc: 'FECHA VENC GCP',
    fecha_presentacion: 'FECHA PRESENTACION', aduana: 'ADUANA CODIGO', despachador: 'DESPACHADOR', operacion: 'OPERACION CODIGO',
    cantidad_items: 'CANTIDAD ITEMS', bultos_cantidad: 'BULTOS CANTIDAD', bultos_codigo: 'BULTOS CODIGO', bultos_descripcion: 'BULTOS DESCRIPCION',
    kilos_brutos: 'KILOS BRUTOS', valor_factura: 'VALOR FACTURA DIN', valor_fob: 'VALOR FOB', valor_flete: 'VALOR FLETE', valor_seguro: 'VALOR SEG',
    valor_cif: 'VALOR CIF', valor_aduanero: 'TOTAL VALOR ADUANERO', ajuste_global: 'AJUSTE GLOBAL', ajuste_signo: 'AJUSTE SIGNO',
    tipo_cambio: 'TIPO CAMBIO', giro_clp: 'VALOR CTA.91 USD', obs_banco: 'OBS.BCO. CENTRAL', cliente_nombre: 'CLIENTE NOMBRE',
    cliente_rut: 'RUT CLIENTE', cliente_direccion: 'CLIENTE DIRECCION', representante_legal: 'REPRESENTANTE LEGAL',
    consignante_nombre: 'CONSIGNANTE NOMBRE', consignante_direccion: 'CONSIGNANTE DIRECCION', consignante_pais: 'CONSIGNANTE PAIS COD.',
    pais_origen: 'PAIS ORIGEN CODIGO', pais_adquisicion: 'PAIS ADQ CODIGO', via_transporte: 'VIA TRANSPORTE CODIGO',
    puerto_embarque: 'PUERTO EMB CODIGO', puerto_desembarque: 'PUERTO DESEMBARQUE CODIGO', tipo_carga: 'TIPO DE CARGA',
    compania_transporte: 'COMPANIA TRANSPORTE', compania_pais: 'PAIS CIA. TRANSPORTADORA CODIGO', compania_rut: 'RUT CIA. TRANSPORTADORA DIN',
    manifiesto_numero: 'MANIFIESTO NUMERO', manifiesto_fecha: 'MANIFIESTO FECHA', conocimiento_numero: 'CONOC EMBARQUE NUMERO',
    conocimiento_fecha: 'CONOC EMBARQUE FECHA', emisor_nombre: 'CONOC EMBARQUE EMISOR', emisor_rut: 'RUT EMICEMB DIN',
    almacenista_nombre: 'ALMACENISTA NOMBRE', fecha_retiro: 'FECHA RETIRO', nave: 'NAVE', regimen: 'REGIMEN IMPORT. CODIGO',
    forma_pago: 'FORMA PAGO COB CODIGO', forma_pago_plazo: 'FORMA PAGO COB PLAZO', moneda: 'MONEDA IMP CODIGO', clausula: 'CLAUSULA COMPRAVEN CODIGO',
    valor_exfab: 'VALOR EXFAB', gastos_fob: 'GASTOS FOB USD', forma_pago_gravamenes: 'FORMA PAGO GRAV CODIGO', cta_699: 'VALOR CTA.699 USD',
    cta_199: 'VALOR CTA.199 USD', cta_223: 'VALOR CTA.223 USD', cta_178: 'VALOR CTA.178 USD', cta_179: 'VALOR CTA.179 USD',
    cta_116: 'VALOR CTA.116 USD', cta_113: 'VALOR CTA.113 USD', cta_222: 'VALOR CTA.222 USD', cta_191: 'VALOR CTA.191 USD',
    numero_aclaracion: 'NUMERO ACLARACION', fecha_anulacion: 'FECHA DESPACHO ANULADO',
  } as Record<string, string>,
  /** Clave interna => encabezado del archivo de ítems, ya normalizado. */
  items: {
    despacho: 'DESPACHO', nro_aceptacion: 'NRO. ACEPT.', nro_item: 'NRO ITEM', cip: 'CIP', descripcion: 'DESC. MERC. COMPLETA',
    unidad: 'UNIDAD MEDIDA', pct_advalorem: '% ADVALOR', advalorem: 'CUENTA ADVALOR', pct_iva: '% IVA', iva: 'CUENTA IVA',
    impuesto_adicional: 'VALOR IMPTO.ADIC.', mercancia_usada: 'VALOR MERC.USADA', obs1_codigo: 'OBS1.ITEM', obs2_codigo: 'OBS2.ITEM',
    obs3_codigo: 'OBS3.ITEM', obs4_codigo: 'OBS4.ITEM', obs1_texto: 'DESC. OBSERV. ( 1 )', obs2_texto: 'DESC. OBSERV. ( 2 )',
    obs3_texto: 'DESC. OBSERV. ( 3 )', obs4_texto: 'DESC. OBSERV. ( 4 )', acuerdo: 'NUMERO ACUERDO', partida_acuerdo: 'PARTIDA ACUERDO',
    correlativo_partida: 'CORRELATIVO PARTIDA', cupo_acuerdo: 'CUPO ACUERDO', signo_ajuste: 'SIGNO AJUSTE ITEM', valor_ajuste: 'VALOR AJUSTE ITEM',
    origen_ajuste: 'ORIGEN AJUSTE ITEM', cantidad: 'CANT. MERCANCIA', precio_fob_unitario: 'PRECIO_FOB UNITARIO', fob: 'VALOR FOB ITEM',
    flete: 'VALOR FLETE ITEM', seguro: 'VALOR SEGURO ITEM', cif: 'CIF ITEM', valor_aduanero: 'VALOR ADUANERO ITEM', partida: 'PARTIDA ARANCELARIA',
  } as Record<string, string>,
  requiredGeneral: ['despacho', 'nro_aceptacion', 'fecha_aceptacion', 'aduana', 'despachador', 'operacion', 'cantidad_items', 'valor_fob', 'valor_cif', 'cliente_rut', 'cliente_nombre', 'moneda', 'clausula'],
  requiredItems: ['despacho', 'nro_item', 'descripcion', 'fob', 'cif', 'valor_aduanero', 'partida'],
  dateKeys: ['fecha_aceptacion', 'fecha_pago', 'fecha_venc', 'fecha_presentacion', 'manifiesto_fecha', 'conocimiento_fecha', 'fecha_retiro', 'fecha_anulacion'],
};

/** Texto corto de cada código de evaluación de la DIN (chips y filtro «Problema»). */
export const DIN_ISSUE_LABELS: Record<string, string> = {
  NUMBER_INVALID: 'Número de aceptación inválido', AGENT_MISMATCH: 'Otro agente', DIN_DUPLICATE: 'Ya existe en la empresa',
  OUT_OF_PERIOD: 'Fuera del mes', OPERATION_NOT_SUPPORTED: 'Operación no soportada', ITEMS_MISSING: 'Sin ítems',
  CATALOG_UNKNOWN: 'Código fuera del Anexo 51', TOTALS_MISMATCH: 'Totales no cuadran', CONSIGNEE_WITHOUT_ADDRESS: 'Consignatario nuevo sin dirección: confirmar',
  CLARIFICATION: 'Con aclaración: confirmar', STORAGE_WITHOUT_CODE: 'Almacenista sin código: confirmar',
  CATALOG_WILL_CREATE: 'Crea catálogo', LEGAL_REP_WITHOUT_RUT: 'Representante sin RUT',
};
