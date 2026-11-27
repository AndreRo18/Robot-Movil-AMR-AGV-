-- =============================================================================
-- Datos de demostración · bodega avícola de cadena de frío
-- Úsalo en desarrollo o para demos con clientes. NO lo cargues en producción.
-- Es idempotente solo sobre una base vacía (después de 001_esquema.sql).
-- =============================================================================
BEGIN;
SET LOCAL app.permitir_edicion_historial = 'on';

-- Zonas ----------------------------------------------------------------------
INSERT INTO zonas (codigo, nombre, tipo, temp_min, temp_max, color, orden) VALUES
  ('REC', 'Recepción y estación de inventario', 'PROCESO',     2,   8,  '#5B6B7A', 1),
  ('CG',  'Congelados',                         'CONGELADO', -25, -18,  '#2F5FD0', 2),
  ('RF',  'Refrigerados',                       'REFRIGERADO', 0,   4,  '#11898F', 3),
  ('SC',  'Secos',                              'SECO',       15,  25,  '#A97A28', 4),
  ('DSP', 'Despacho',                           'DESPACHO',    2,   8,  '#6B4FA0', 5);

-- Ubicaciones: 4 racks × 3 niveles × 5 posiciones por zona de almacenamiento
INSERT INTO ubicaciones (zona_id, codigo, tipo, rack, nivel, posicion, capacidad_estibas)
SELECT z.id,
       format('%s-R%s-N%s-P%s', z.codigo, lpad(r::text, 2, '0'), n, lpad(p::text, 2, '0')),
       'RACK', r, n, p, 1
FROM zonas z
CROSS JOIN generate_series(1, 4) r
CROSS JOIN generate_series(1, 3) n
CROSS JOIN generate_series(1, 5) p
WHERE z.codigo IN ('CG', 'RF', 'SC');

-- Estación de inventario (buffers de paso del AMR)
INSERT INTO ubicaciones (zona_id, codigo, tipo, posicion, capacidad_estibas)
SELECT z.id, format('REC-B%s', lpad(p::text, 2, '0')), 'BUFFER', p, 2
FROM zonas z CROSS JOIN generate_series(1, 6) p WHERE z.codigo = 'REC';

-- Cuatro muelles de despacho
INSERT INTO ubicaciones (zona_id, codigo, tipo, posicion, capacidad_estibas)
SELECT z.id, format('DSP-M%s', p), 'MUELLE', p, 4
FROM zonas z CROSS JOIN generate_series(1, 4) p WHERE z.codigo = 'DSP';

-- Catálogo -------------------------------------------------------------------
INSERT INTO categorias (nombre) VALUES
  ('Pollo entero'), ('Presas'), ('Procesados'), ('Insumos'), ('Empaque');

INSERT INTO productos (sku, nombre, categoria_id, clase_temperatura, unidad, peso_unidad_kg, vida_util_dias, stock_minimo, stock_maximo)
SELECT v.sku, v.nombre, c.id, v.clase::clase_temperatura, v.unidad::unidad_medida, v.peso, v.vida, v.minimo, v.maximo
FROM (VALUES
  ('CG-POL-ENT', 'Pollo entero congelado',       'Pollo entero', 'CONGELADO',   'CANASTILLA', 20.0, 365, 120, 600),
  ('CG-ALA',     'Alas de pollo congeladas',     'Presas',       'CONGELADO',   'CANASTILLA', 18.0, 365,  80, 400),
  ('CG-MUS',     'Muslos congelados',            'Presas',       'CONGELADO',   'CANASTILLA', 18.0, 365,  80, 400),
  ('CG-NUG',     'Nuggets apanados',             'Procesados',   'CONGELADO',   'CAJA',        6.0, 270, 150, 700),
  ('RF-POL-ENT', 'Pollo entero fresco',          'Pollo entero', 'REFRIGERADO', 'CANASTILLA', 20.0,  10, 100, 400),
  ('RF-PEC',     'Pechuga fresca',               'Presas',       'REFRIGERADO', 'CANASTILLA', 15.0,   8, 100, 350),
  ('RF-MOL',     'Carne molida de pollo',        'Procesados',   'REFRIGERADO', 'CAJA',        5.0,   6,  60, 250),
  ('RF-SAL',     'Salchicha de pollo',           'Procesados',   'REFRIGERADO', 'CAJA',        4.0,  45,  80, 300),
  ('SC-HAR',     'Harina para apanar',           'Insumos',      'SECO',        'UNIDAD',     25.0, 180,  40, 200),
  ('SC-BOL',     'Bolsas de empaque al vacío',   'Empaque',      'SECO',        'CAJA',       10.0, 720,  30, 150),
  ('SC-ETQ',     'Rollos de etiquetas',          'Empaque',      'SECO',        'CAJA',        3.0, 720,  20, 100)
) AS v(sku, nombre, categoria, clase, unidad, peso, vida, minimo, maximo)
JOIN categorias c ON c.nombre = v.categoria;

-- Lotes: producción escalonada en las últimas semanas
INSERT INTO lotes (producto_id, codigo, fecha_produccion, fecha_vencimiento)
SELECT p.id,
       format('L%s-%s', to_char(current_date - d, 'YYMMDD'), p.id),
       current_date - d,
       current_date - d + p.vida_util_dias
FROM productos p
CROSS JOIN (VALUES (2), (5), (9)) AS t(d);

-- Existencias iniciales vía la función oficial (genera el historial) --------
DO $$
DECLARE
  r          record;
  v_ubic     int;
  v_n        int := 0;
  v_mov      bigint;
BEGIN
  FOR r IN
    SELECT l.id AS lote_id, p.sku, p.clase_temperatura, l.fecha_produccion,
           CASE p.sku
             WHEN 'CG-POL-ENT' THEN 64  WHEN 'CG-ALA' THEN 40  WHEN 'CG-MUS' THEN 18
             WHEN 'CG-NUG'     THEN 110 WHEN 'RF-POL-ENT' THEN 45 WHEN 'RF-PEC' THEN 30
             WHEN 'RF-MOL'     THEN 0   WHEN 'RF-SAL' THEN 50  WHEN 'SC-HAR' THEN 28
             WHEN 'SC-BOL'     THEN 22  ELSE 9
           END AS cantidad
    FROM lotes l JOIN productos p ON p.id = l.producto_id
    ORDER BY l.fecha_produccion, p.id
  LOOP
    CONTINUE WHEN r.cantidad = 0;
    v_n := v_n + 1;

    -- primera ubicación libre de la zona correcta
    SELECT u.id INTO v_ubic
    FROM ubicaciones u JOIN zonas z ON z.id = u.zona_id
    WHERE z.tipo::text = r.clase_temperatura::text
      AND NOT EXISTS (SELECT 1 FROM existencias e WHERE e.ubicacion_id = u.id)
    ORDER BY u.rack, u.nivel, u.posicion
    LIMIT 1;

    v_mov := registrar_movimiento(
      'ENTRADA', r.lote_id, NULL, v_ubic, r.cantidad,
      format('EST-%s', lpad(v_n::text, 5, '0')), NULL, 'OP-' || to_char(r.fecha_produccion, 'YYMMDD'),
      'ROBOT', NULL, NULL,
      CASE r.clase_temperatura WHEN 'CONGELADO' THEN 'AGV-CG-01'
                               WHEN 'REFRIGERADO' THEN 'AGV-RF-01' ELSE 'AGV-SC-01' END
    );

    -- fechar el ingreso el día de producción (+ hora del turno) para el orden FIFO
    UPDATE existencias SET fecha_ingreso = (r.fecha_produccion + time '05:30' + (v_n * interval '7 minutes')) AT TIME ZONE 'America/Bogota'
    WHERE lote_id = r.lote_id AND ubicacion_id = v_ubic;
    UPDATE movimientos SET creado = (r.fecha_produccion + time '05:30' + (v_n * interval '7 minutes')) AT TIME ZONE 'America/Bogota'
    WHERE id = v_mov;
  END LOOP;
END;
$$;

-- Unos movimientos del día: despacho a muelle y ajuste por conteo
DO $$
DECLARE
  v_ex record;
  v_mov bigint;
BEGIN
  SELECT * INTO v_ex FROM v_existencias WHERE sku = 'CG-POL-ENT' ORDER BY orden_despacho LIMIT 1;
  v_mov := registrar_movimiento('TRASLADO', v_ex.lote_id, v_ex.ubicacion_id,
    (SELECT id FROM ubicaciones WHERE codigo = 'DSP-M2'), 20, v_ex.estiba_codigo,
    NULL, 'DESP-1042', 'ROBOT', NULL, NULL, 'AMR-01');
  UPDATE movimientos SET creado = (current_date + time '06:40') AT TIME ZONE 'America/Bogota' WHERE id = v_mov;

  v_mov := registrar_movimiento('SALIDA', v_ex.lote_id,
    (SELECT id FROM ubicaciones WHERE codigo = 'DSP-M2'), NULL, 20, v_ex.estiba_codigo,
    NULL, 'DESP-1042', 'SISTEMA', NULL, NULL, NULL);
  UPDATE movimientos SET creado = (current_date + time '07:05') AT TIME ZONE 'America/Bogota' WHERE id = v_mov;

  SELECT * INTO v_ex FROM v_existencias WHERE sku = 'RF-SAL' ORDER BY orden_despacho LIMIT 1;
  v_mov := registrar_movimiento('AJUSTE', v_ex.lote_id, NULL, v_ex.ubicacion_id, -2, v_ex.estiba_codigo,
    'Conteo cíclico: 2 cajas con empaque roto', NULL, 'SISTEMA', NULL, NULL, NULL);
  UPDATE movimientos SET creado = (current_date + time '07:20') AT TIME ZONE 'America/Bogota' WHERE id = v_mov;
END;
$$;

-- Un lote de pechuga cerca de vencer (dispara alerta POR_VENCER)
UPDATE lotes SET fecha_vencimiento = current_date + 2
WHERE producto_id = (SELECT id FROM productos WHERE sku = 'RF-PEC')
  AND fecha_produccion = current_date - 9;

-- Un lote de alas congeladas a 75 días de vencer (alerta informativa de 3 meses)
UPDATE lotes SET fecha_vencimiento = current_date + 75
WHERE producto_id = (SELECT id FROM productos WHERE sku = 'CG-ALA')
  AND fecha_produccion = current_date - 9;

COMMIT;
