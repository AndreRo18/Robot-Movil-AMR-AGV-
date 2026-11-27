import { z } from "zod";
import { ok, parametros, ruta } from "@/lib/api";
import { exigirPermiso } from "@/lib/sesion";
import { listar } from "@/lib/repos/alertas";
import { SEVERIDADES } from "@/lib/validacion";

const filtros = z.object({ severidad: z.enum(SEVERIDADES).optional(), tipo: z.string().optional() });

/** Alertas calculadas en vivo: mínimos, vencimientos y cadena de frío. */
export const GET = ruta(async (req) => {
  await exigirPermiso(req, "inventario:leer");
  const filas = await listar(filtros.parse(parametros(req)));
  return ok(filas, { meta: { total: filas.length } });
});
