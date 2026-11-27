import { idNumerico, leerJson, ok, ruta } from "@/lib/api";
import { exigirPermiso, exigirUsuario } from "@/lib/sesion";
import { editarUsuario } from "@/lib/repos/usuarios";
import { usuarioEdicion } from "@/lib/validacion";

/** Cambia el rol o desactiva a un usuario. */
export const PATCH = ruta<{ id: string }>(async (req, { id }) => {
  const actor = exigirUsuario(await exigirPermiso(req, "usuarios:gestionar"));
  const cambios = usuarioEdicion.parse(await leerJson(req));
  return ok(await editarUsuario(idNumerico(id), cambios, actor.id));
});
