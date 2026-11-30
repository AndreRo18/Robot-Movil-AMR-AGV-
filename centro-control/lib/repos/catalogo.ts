import "server-only";
import { consulta, unaFila } from "../db";
import { noEncontrado } from "../errores";
import { auditar } from "./auditoria";

export type Producto = {
  id: number;
  sku: string;
  nombre: string;
  categoria_id: number | null;
  categoria: string | null;
  clase_temperatura: string;
  unidad: string;
  peso_unidad_kg: number;
  vida_util_dias: number | null;
  stock_minimo: number;
  stock_maximo: number | null;
  activo: boolean;
  /** Umbrales propios del producto; null = usa el de la empresa. */
  dias_alerta_vencimiento: number | null;
  dias_fefo: number | null;
  dias_caducado: number | null;
  /** Umbrales que realmente se aplican (propios o de la empresa). */
  alerta_efectiva: number;
  fefo_efectivo: number;
  caducado_efectivo: number;
};

const SELECT_PRODUCTO = `
  SELECT p.id, p.sku, p.nombre, p.categoria_id, c.nombre AS categoria, p.clase_temperatura, p.unidad,
         p.peso_unidad_kg::float8, p.vida_util_dias, p.stock_minimo, p.stock_maximo, p.activo,
         p.dias_alerta_vencimiento, p.dias_fefo, p.dias_caducado,
         umbral_producto(p.id, 'dias_alerta_vencimiento', 90) AS alerta_efectiva,
         umbral_producto(p.id, 'dias_fefo', 30)               AS fefo_efectivo,
         umbral_producto(p.id, 'dias_caducado', 7)            AS caducado_efectivo
  FROM productos p LEFT JOIN categorias c ON c.id = p.categoria_id`;

export async function listarProductos(empresa: number, incluirInactivos = false) {
  return consulta<Producto>(
    `${SELECT_PRODUCTO} WHERE p.empresa_id = $1 ${incluirInactivos ? "" : "AND p.activo"} ORDER BY p.sku`,
    [empresa],
  );
}

export async function obtenerProducto(empresa: number, id: number) {
  return unaFila<Producto>(`${SELECT_PRODUCTO} WHERE p.empresa_id = $1 AND p.id = $2`, [empresa, id]);
}

export async function crearProducto(
  empresa: number,
  d: {
    sku: string; nombre: string; categoria_id?: number; clase_temperatura: string; unidad: string;
    peso_unidad_kg: number; vida_util_dias?: number; stock_minimo: number; stock_maximo?: number;
    dias_alerta_vencimiento?: number; dias_fefo?: number; dias_caducado?: number;
  },
  usuarioId: number,
) {
  const fila = await unaFila<{ id: number }>(
    `INSERT INTO productos (empresa_id, sku, nombre, categoria_id, clase_temperatura, unidad, peso_unidad_kg, vida_util_dias, stock_minimo, stock_maximo,
                            dias_alerta_vencimiento, dias_fefo, dias_caducado)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING id`,
    [empresa, d.sku, d.nombre, d.categoria_id ?? null, d.clase_temperatura, d.unidad, d.peso_unidad_kg,
     d.vida_util_dias ?? null, d.stock_minimo, d.stock_maximo ?? null,
     d.dias_alerta_vencimiento ?? null, d.dias_fefo ?? null, d.dias_caducado ?? null],
  );
  await auditar(empresa, usuarioId, "producto.creado", "productos", fila!.id, d);
  return obtenerProducto(empresa, fila!.id);
}

const EDITABLES = ["nombre", "categoria_id", "peso_unidad_kg", "vida_util_dias", "stock_minimo", "stock_maximo", "activo",
  "dias_alerta_vencimiento", "dias_fefo", "dias_caducado"] as const;

export async function editarProducto(
  empresa: number,
  id: number,
  cambios: Partial<Record<(typeof EDITABLES)[number], unknown>>,
  usuarioId: number,
) {
  const sets: string[] = [];
  const valores: unknown[] = [];
  for (const campo of EDITABLES) {
    if (campo in cambios) {
      valores.push(cambios[campo]);
      sets.push(`${campo} = $${valores.length}`);
    }
  }
  valores.push(id, empresa);
  const fila = await unaFila<{ id: number }>(
    `UPDATE productos SET ${sets.join(", ")}, actualizado = now()
     WHERE id = $${valores.length - 1} AND empresa_id = $${valores.length} RETURNING id`,
    valores,
  );
  if (!fila) throw noEncontrado("El producto");
  await auditar(empresa, usuarioId, "producto.editado", "productos", id, cambios);
  return obtenerProducto(empresa, id);
}

export async function listarCategorias(empresa: number) {
  return consulta<{ id: number; nombre: string }>(
    `SELECT id, nombre FROM categorias WHERE empresa_id = $1 ORDER BY nombre`, [empresa],
  );
}

export async function crearCategoria(empresa: number, nombre: string) {
  return unaFila<{ id: number; nombre: string }>(
    `INSERT INTO categorias (empresa_id, nombre) VALUES ($1, $2) RETURNING id, nombre`, [empresa, nombre],
  );
}

export async function listarLotes(empresa: number, sku?: string) {
  return consulta<{ id: number; sku: string; codigo: string; fecha_produccion: string; fecha_vencimiento: string; estado_lote: string; cantidad: number }>(
    `SELECT l.id, p.sku, l.codigo, l.fecha_produccion::text, l.fecha_vencimiento::text,
            estado_lote_producto(p.id, l.fecha_vencimiento) AS estado_lote,
            coalesce(sum(e.cantidad), 0)::int AS cantidad
     FROM lotes l JOIN productos p ON p.id = l.producto_id
     LEFT JOIN existencias e ON e.lote_id = l.id
     WHERE p.empresa_id = $1 AND ($2::text IS NULL OR p.sku = $2)
     GROUP BY l.id, p.sku, p.empresa_id
     ORDER BY l.fecha_vencimiento DESC, l.codigo
     LIMIT 500`,
    [empresa, sku?.toUpperCase() ?? null],
  );
}

export async function crearLote(empresa: number, d: { sku: string; codigo: string; fecha_produccion: string; fecha_vencimiento?: string }) {
  const fila = await unaFila<{ id: number }>(
    `INSERT INTO lotes (producto_id, codigo, fecha_produccion, fecha_vencimiento)
     SELECT p.id, $3, $4::date, coalesce($5::date, $4::date + coalesce(p.vida_util_dias, 0))
     FROM productos p WHERE p.empresa_id = $1 AND p.sku = $2
     RETURNING id`,
    [empresa, d.sku.toUpperCase(), d.codigo, d.fecha_produccion, d.fecha_vencimiento ?? null],
  );
  if (!fila) throw noEncontrado(`El producto ${d.sku}`);
  return fila;
}
