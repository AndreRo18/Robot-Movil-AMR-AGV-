-- Pruebas de reglas de negocio. Ejecutar sobre una base con esquema + demo:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/pruebas/reglas_negocio.sql
-- Todo corre dentro de una transacción que se revierte al final.
BEGIN;

CREATE FUNCTION pg_temp.espera_error(p_sql text, p_codigo text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE p_sql;
  RAISE EXCEPTION 'FALLO: se esperaba el error % y no ocurrió', p_codigo;
EXCEPTION WHEN raise_exception THEN
  IF SQLERRM NOT LIKE p_codigo || '|%' THEN
    RAISE EXCEPTION 'FALLO: se esperaba %, llegó: %', p_codigo, SQLERRM;
  END IF;
  RAISE NOTICE 'ok  %', p_codigo;
END;
$$;

DO $$
DECLARE
  v_lote_cg  int := (SELECT l.id FROM lotes l JOIN productos p ON p.id = l.producto_id WHERE p.sku = 'CG-ALA' LIMIT 1);
  v_rack_rf  int := (SELECT id FROM ubicaciones WHERE codigo = 'RF-R04-N3-P05');
  v_rack_cg  int := (SELECT id FROM ubicaciones WHERE codigo = 'CG-R04-N3-P05');
  v_buffer   int := (SELECT id FROM ubicaciones WHERE codigo = 'REC-B06');
  v_antes    int;
  v_despues  int;
  v_movs     bigint;
BEGIN
  -- 1. Entrada válida suma stock y escribe historial
  SELECT cantidad INTO v_antes FROM v_stock_producto WHERE sku = 'CG-ALA';
  SELECT count(*) INTO v_movs FROM movimientos;
  PERFORM registrar_movimiento('ENTRADA', v_lote_cg, NULL, v_rack_cg, 10, 'EST-T1', NULL, NULL, 'USUARIO', NULL, NULL, NULL);
  SELECT cantidad INTO v_despues FROM v_stock_producto WHERE sku = 'CG-ALA';
  ASSERT v_despues = v_antes + 10, 'la entrada no sumó stock';
  ASSERT (SELECT count(*) FROM movimientos) = v_movs + 1, 'la entrada no quedó en el historial';
  RAISE NOTICE 'ok  entrada suma stock e historial';

  -- 2. Traslado mueve la estiba completa a un buffer (zona PROCESO acepta todo)
  PERFORM registrar_movimiento('TRASLADO', v_lote_cg, v_rack_cg, v_buffer, 10, 'EST-T1', NULL, NULL, 'ROBOT', NULL, NULL, 'AMR-01');
  ASSERT NOT EXISTS (SELECT 1 FROM existencias WHERE ubicacion_id = v_rack_cg), 'origen no quedó vacío';
  ASSERT (SELECT cantidad FROM existencias WHERE ubicacion_id = v_buffer AND estiba_codigo = 'EST-T1') = 10, 'destino sin stock';
  RAISE NOTICE 'ok  traslado mueve estiba y libera origen';
END;
$$;

-- 3. Cadena de frío: congelado no entra a refrigerados
SELECT pg_temp.espera_error($q$
  SELECT registrar_movimiento('ENTRADA',
    (SELECT l.id FROM lotes l JOIN productos p ON p.id = l.producto_id WHERE p.sku = 'CG-ALA' LIMIT 1),
    NULL, (SELECT id FROM ubicaciones WHERE codigo = 'RF-R04-N3-P05'), 5, 'EST-T2', NULL, NULL, 'USUARIO', NULL, NULL, NULL)
$q$, 'ZONA_INCOMPATIBLE');

-- 4. No se puede sacar más de lo que hay
SELECT pg_temp.espera_error($q$
  SELECT registrar_movimiento('SALIDA', e.lote_id, NULL, NULL, 1, '', NULL, NULL, 'USUARIO', NULL, NULL, NULL)
  FROM existencias e LIMIT 1
$q$, 'DATOS_INVALIDOS');

SELECT pg_temp.espera_error($q$
  SELECT registrar_movimiento('SALIDA', e.lote_id, e.ubicacion_id, NULL, e.cantidad + 1, e.estiba_codigo, NULL, NULL, 'USUARIO', NULL, NULL, NULL)
  FROM existencias e LIMIT 1
$q$, 'STOCK_INSUFICIENTE');

-- 5. Una posición de rack admite una sola estiba
SELECT pg_temp.espera_error($q$
  SELECT registrar_movimiento('ENTRADA', e.lote_id, NULL, e.ubicacion_id, 5, 'OTRA-ESTIBA', NULL, NULL, 'USUARIO', NULL, NULL, NULL)
  FROM existencias e JOIN ubicaciones u ON u.id = e.ubicacion_id WHERE u.tipo = 'RACK' LIMIT 1
$q$, 'UBICACION_LLENA');

-- 6. Ajuste exige motivo
SELECT pg_temp.espera_error($q$
  SELECT registrar_movimiento('AJUSTE', e.lote_id, NULL, e.ubicacion_id, -1, e.estiba_codigo, '  ', NULL, 'USUARIO', NULL, NULL, NULL)
  FROM existencias e LIMIT 1
$q$, 'DATOS_INVALIDOS');

-- 7. El historial no se puede editar
SELECT pg_temp.espera_error($q$ UPDATE movimientos SET cantidad = 999 $q$, 'HISTORIAL_INMUTABLE');
SELECT pg_temp.espera_error($q$ DELETE FROM movimientos $q$, 'HISTORIAL_INMUTABLE');

-- 8. Alertas esperadas de los datos demo
DO $$
BEGIN
  ASSERT EXISTS (SELECT 1 FROM v_alertas WHERE tipo = 'AGOTADO'    AND titulo LIKE 'RF-MOL%'), 'falta alerta AGOTADO';
  ASSERT EXISTS (SELECT 1 FROM v_alertas WHERE tipo = 'STOCK_BAJO' AND titulo LIKE 'CG-MUS%'), 'falta alerta STOCK_BAJO';
  ASSERT EXISTS (SELECT 1 FROM v_alertas WHERE tipo = 'POR_VENCER' AND severidad = 'ADVERTENCIA'), 'falta alerta POR_VENCER (≤ 30 días)';
  -- ventana de 3 meses: un lote a 75 días alerta como informativa; uno a 365 días no alerta
  ASSERT EXISTS (SELECT 1 FROM v_alertas WHERE tipo = 'POR_VENCER' AND severidad = 'INFO' AND sku = 'CG-ALA'), 'falta alerta informativa a 75 días';
  ASSERT NOT EXISTS (SELECT 1 FROM v_alertas WHERE tipo = 'POR_VENCER' AND sku = 'CG-POL-ENT'), 'un lote a 1 año no debe alertar';
  RAISE NOTICE 'ok  alertas de mínimos y vencimiento a 3 meses';
END;
$$;

ROLLBACK;
