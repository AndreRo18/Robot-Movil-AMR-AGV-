import { ok, ruta } from "@/lib/api";
import { exigirPermiso } from "@/lib/sesion";
import { ocupacionZonas, resumen } from "@/lib/repos/inventario";

export const GET = ruta(async (req) => {
  await exigirPermiso(req, "inventario:leer");
  const [indicadores, zonas] = await Promise.all([resumen(), ocupacionZonas()]);
  return ok({ indicadores, zonas });
});
