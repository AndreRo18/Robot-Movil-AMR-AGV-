import "server-only";
import { consulta, unaFila, Filtros } from "../db";
import type { CeldaMapa, Existencia, OcupacionZona, StockProducto } from "../tipos";

export type Resumen = {
  productos: number;
  unidades: number;
  peso_kg: number;
  estibas: number;
  ubicaciones: number;
  ubicaciones_ocupadas: number;
  ocupacion: number;
  alertas_criticas: number;
  alertas_advertencia: number;
  movimientos_hoy: number;
};

export async function resumen(): Promise<Resumen> {
  const fila = await unaFila<Resumen>(`
    SELECT
      (SELECT count(*) FROM productos WHERE activo)::int                          AS productos,
      (SELECT coalesce(sum(cantidad), 0) FROM existencias)::int                    AS unidades,
      (SELECT coalesce(sum(peso_kg), 0) FROM v_existencias)::float8                AS peso_kg,
      (SELECT count(DISTINCT estiba_codigo) FROM existencias WHERE estiba_codigo <> '')::int AS estibas,
      (SELECT coalesce(sum(ubicaciones), 0) FROM v_ocupacion_zona WHERE tipo IN ('CONGELADO','REFRIGERADO','SECO'))::int AS ubicaciones,
      (SELECT coalesce(sum(ocupadas), 0)    FROM v_ocupacion_zona WHERE tipo IN ('CONGELADO','REFRIGERADO','SECO'))::int AS ubicaciones_ocupadas,
      0::float8 AS ocupacion,
      (SELECT count(*) FROM v_alertas WHERE severidad = 'CRITICA')::int            AS alertas_criticas,
      (SELECT count(*) FROM v_alertas WHERE severidad = 'ADVERTENCIA')::int        AS alertas_advertencia,
      (SELECT count(*) FROM movimientos WHERE creado >= date_trunc('day', now() AT TIME ZONE 'America/Bogota') AT TIME ZONE 'America/Bogota')::int AS movimientos_hoy
  `);
  const r = fila!;
  r.ocupacion = r.ubicaciones ? Math.round((1000 * r.ubicaciones_ocupadas) / r.ubicaciones) / 10 : 0;
  return r;
}

export async function stockPorProducto(f: { q?: string; clase?: string; estado?: string } = {}) {
  const w = new Filtros()
    .agregar("(sku ILIKE ? OR producto ILIKE ?)", f.q ? `%${f.q}%` : undefined)
    .agregar("clase_temperatura = ?", f.clase)
    .agregar("estado = ?", f.estado);
  return consulta<StockProducto>(
    `SELECT * FROM v_stock_producto ${w.where()}
     ORDER BY CASE estado WHEN 'AGOTADO' THEN 0 WHEN 'BAJO' THEN 1 WHEN 'SOBRESTOCK' THEN 2 ELSE 3 END, sku`,
    w.valores,
  );
}

export async function existencias(f: { sku?: string; zona?: string; ubicacion?: string; lote?: string } = {}) {
  const w = new Filtros()
    .agregar("sku = ?", f.sku?.toUpperCase())
    .agregar("zona_codigo = ?", f.zona?.toUpperCase())
    .agregar("ubicacion = ?", f.ubicacion?.toUpperCase())
    .agregar("lote = ?", f.lote);
  return consulta<Existencia>(
    `SELECT * FROM v_existencias ${w.where()} ORDER BY sku, orden_despacho LIMIT 1000`,
    w.valores,
  );
}

export async function ocupacionZonas() {
  return consulta<OcupacionZona>(`SELECT * FROM v_ocupacion_zona ORDER BY orden, codigo`);
}

/** Celdas de una zona para dibujar el mapa de racks. */
export async function mapaZona(zonaCodigo: string) {
  return consulta<CeldaMapa>(
    `SELECT u.id AS ubicacion_id, u.codigo, u.tipo, u.rack, u.nivel, u.posicion, u.activo, u.capacidad_estibas,
            count(DISTINCT e.estiba_codigo)::int AS estibas,
            coalesce(sum(e.cantidad), 0)::int     AS cantidad,
            string_agg(DISTINCT p.sku || ' · ' || l.codigo, ', ') AS contenido,
            coalesce(bool_or(l.fecha_vencimiento <= current_date + coalesce(
              (SELECT valor::int FROM configuracion WHERE clave = 'dias_advertencia_vencimiento'), 30)), false) AS vence_pronto
     FROM ubicaciones u
     JOIN zonas z ON z.id = u.zona_id
     LEFT JOIN existencias e ON e.ubicacion_id = u.id
     LEFT JOIN lotes l ON l.id = e.lote_id
     LEFT JOIN productos p ON p.id = l.producto_id
     WHERE z.codigo = $1
     GROUP BY u.id
     ORDER BY u.rack NULLS LAST, u.nivel DESC NULLS LAST, u.posicion, u.codigo`,
    [zonaCodigo.toUpperCase()],
  );
}

/**
 * Qué estibas despachar primero para cubrir una cantidad:
 * FIFO por fecha de ingreso y, a igualdad, FEFO por vencimiento.
 * Excluye lotes vencidos.
 */
export async function sugerenciaDespacho(sku: string, cantidad: number) {
  const filas = await consulta<Existencia & { acumulado: number }>(
    `SELECT *, sum(cantidad) OVER (ORDER BY orden_despacho)::int AS acumulado
     FROM v_existencias
     WHERE sku = $1 AND dias_para_vencer >= 0 AND zona_tipo IN ('CONGELADO','REFRIGERADO','SECO')
     ORDER BY orden_despacho`,
    [sku.toUpperCase()],
  );
  const plan: Array<Existencia & { tomar: number }> = [];
  let faltan = cantidad;
  for (const f of filas) {
    if (faltan <= 0) break;
    const tomar = Math.min(f.cantidad, faltan);
    plan.push({ ...f, tomar });
    faltan -= tomar;
  }
  return { sku: sku.toUpperCase(), solicitado: cantidad, cubierto: cantidad - Math.max(faltan, 0), plan };
}

/** Umbrales de vencimiento configurados (días). */
export async function umbralesVencimiento() {
  const fila = await unaFila<{ alerta: number; advertencia: number }>(
    `SELECT
       coalesce((SELECT valor::int FROM configuracion WHERE clave = 'dias_alerta_vencimiento'), 90)      AS alerta,
       coalesce((SELECT valor::int FROM configuracion WHERE clave = 'dias_advertencia_vencimiento'), 30) AS advertencia`,
  );
  return fila ?? { alerta: 90, advertencia: 30 };
}
