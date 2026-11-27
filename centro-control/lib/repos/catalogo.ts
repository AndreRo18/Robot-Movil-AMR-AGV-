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
};

const SELECT_PRODUCTO = `
  SELECT p.id, p.sku, p.nombre, p.categoria_id, c.nombre AS categoria, p.clase_temperatura, p.unidad,
         p.peso_unidad_kg::float8, p.vida_util_dias, p.stock_minimo, p.stock_maximo, p.activo
  FROM productos p LEFT JOIN categorias c ON c.id = p.categoria_id`;

export async function listarProductos(incluirInactivos = false) {
  return consulta<Producto>(`${SELECT_PRODUCTO} ${incluirInactivos ? "" : "WHERE p.activo"} ORDER BY p.sku`);
}

export async function obtenerProducto(id: number) {
  return unaFila<Producto>(`${SELECT_PRODUCTO} WHERE p.id = $1`, [id]);
}

export async function crearProducto(
  d: {
    sku: string; nombre: string; categoria_id?: number; clase_temperatura: string; unidad: string;
    peso_unidad_kg: number; vida_util_dias?: number; stock_minimo: number; stock_maximo?: number;
  },
  usuarioId: number,
) {
  const fila = await unaFila<{ id: number }>(
    `INSERT INTO productos (sku, nombre, categoria_id, clase_temperatura, unidad, peso_unidad_kg, vida_util_dias, stock_minimo, stock_maximo)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [d.sku, d.nombre, d.categoria_id ?? null, d.clase_temperatura, d.unidad, d.peso_unidad_kg,
     d.vida_util_dias ?? null, d.stock_minimo, d.stock_maximo ?? null],
  );
  await auditar(usuarioId, "producto.creado", "productos", fila!.id, d);
  return obtenerProducto(fila!.id);
}

const EDITABLES = ["nombre", "categoria_id", "peso_unidad_kg", "vida_util_dias", "stock_minimo", "stock_maximo", "activo"] as const;

export async function editarProducto(id: number, cambios: Partial<Record<(typeof EDITABLES)[number], unknown>>, usuarioId: number) {
  const sets: string[] = [];
  const valores: unknown[] = [];
  for (const campo of EDITABLES) {
    if (campo in cambios) {
      valores.push(cambios[campo]);
      sets.push(`${campo} = $${valores.length}`);
    }
  }
  valores.push(id);
  const fila = await unaFila<{ id: number }>(
    `UPDATE productos SET ${sets.join(", ")}, actualizado = now() WHERE id = $${valores.length} RETURNING id`,
    valores,
  );
  if (!fila) throw noEncontrado("El producto");
  await auditar(usuarioId, "producto.editado", "productos", id, cambios);
  return obtenerProducto(id);
}

export async function listarCategorias() {
  return consulta<{ id: number; nombre: string }>(`SELECT id, nombre FROM categorias ORDER BY nombre`);
}

export async function listarLotes(sku?: string) {
  return consulta<{ id: number; sku: string; codigo: string; fecha_produccion: string; fecha_vencimiento: string; cantidad: number }>(
    `SELECT l.id, p.sku, l.codigo, l.fecha_produccion::text, l.fecha_vencimiento::text,
            coalesce(sum(e.cantidad), 0)::int AS cantidad
     FROM lotes l JOIN productos p ON p.id = l.producto_id
     LEFT JOIN existencias e ON e.lote_id = l.id
     WHERE ($1::text IS NULL OR p.sku = $1)
     GROUP BY l.id, p.sku
     ORDER BY l.fecha_vencimiento, l.codigo
     LIMIT 500`,
    [sku?.toUpperCase() ?? null],
  );
}

export async function crearLote(d: { sku: string; codigo: string; fecha_produccion: string; fecha_vencimiento?: string }) {
  const fila = await unaFila<{ id: number }>(
    `INSERT INTO lotes (producto_id, codigo, fecha_produccion, fecha_vencimiento)
     SELECT p.id, $2, $3::date, coalesce($4::date, $3::date + coalesce(p.vida_util_dias, 0))
     FROM productos p WHERE p.sku = $1
     RETURNING id`,
    [d.sku.toUpperCase(), d.codigo, d.fecha_produccion, d.fecha_vencimiento ?? null],
  );
  if (!fila) throw noEncontrado(`El producto ${d.sku}`);
  return fila;
}
