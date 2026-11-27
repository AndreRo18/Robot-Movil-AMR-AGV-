import { ok, ruta } from "@/lib/api";
import { noAutenticado } from "@/lib/errores";
import { NOMBRE_ROL, puede, type Permiso } from "@/lib/permisos";
import { obtenerActor } from "@/lib/sesion";

const PERMISOS: Permiso[] = [
  "inventario:leer", "movimientos:registrar", "movimientos:ajustar", "catalogo:gestionar",
  "ubicaciones:gestionar", "usuarios:gestionar", "apikeys:gestionar",
];

/** Quién soy y qué puedo hacer (sirve para usuarios y equipos). */
export const GET = ruta(async (req) => {
  const actor = await obtenerActor(req);
  if (!actor) throw noAutenticado();
  return ok({
    ...actor,
    rol_nombre: NOMBRE_ROL[actor.rol],
    permisos: PERMISOS.filter((p) => puede(actor.rol, p)),
  });
});
