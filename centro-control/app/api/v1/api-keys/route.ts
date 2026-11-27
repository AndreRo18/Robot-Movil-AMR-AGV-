import { leerJson, ok, ruta } from "@/lib/api";
import { exigirPermiso, exigirUsuario } from "@/lib/sesion";
import { crearApiKey, listarApiKeys } from "@/lib/repos/usuarios";
import { apiKeyNueva } from "@/lib/validacion";

export const GET = ruta(async (req) => {
  await exigirPermiso(req, "apikeys:gestionar");
  return ok(await listarApiKeys());
});

/** Crea una clave para un equipo. La respuesta trae la clave completa una sola vez. */
export const POST = ruta(async (req) => {
  const actor = exigirUsuario(await exigirPermiso(req, "apikeys:gestionar"));
  const datos = apiKeyNueva.parse(await leerJson(req));
  return ok(await crearApiKey(datos, actor.id), { estado: 201 });
});
