import { ok, parametros, ruta } from "@/lib/api";
import { exigirPermiso } from "@/lib/sesion";
import { stockPorProducto } from "@/lib/repos/inventario";
import { filtrosStock } from "@/lib/validacion";

/** Stock consolidado por producto, con estado frente a mínimo y máximo. */
export const GET = ruta(async (req) => {
  await exigirPermiso(req, "inventario:leer");
  const filas = await stockPorProducto(filtrosStock.parse(parametros(req)));
  return ok(filas, { meta: { total: filas.length } });
});
