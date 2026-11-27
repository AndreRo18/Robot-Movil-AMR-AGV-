import { ok, parametros, ruta } from "@/lib/api";
import { exigirPermiso } from "@/lib/sesion";
import { existencias } from "@/lib/repos/inventario";
import { filtrosExistencias } from "@/lib/validacion";

/** Detalle por lote, ubicación y estiba, en orden de despacho (FIFO → FEFO). */
export const GET = ruta(async (req) => {
  await exigirPermiso(req, "inventario:leer");
  const filas = await existencias(filtrosExistencias.parse(parametros(req)));
  return ok(filas, { meta: { total: filas.length } });
});
