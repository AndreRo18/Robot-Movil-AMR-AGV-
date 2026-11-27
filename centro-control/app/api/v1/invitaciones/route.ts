import { leerJson, ok, ruta } from "@/lib/api";
import { exigirPermiso, exigirUsuario } from "@/lib/sesion";
import { invitar, listarInvitaciones } from "@/lib/repos/usuarios";
import { invitacionNueva } from "@/lib/validacion";

export const GET = ruta(async (req) => {
  const { empresa } = await exigirPermiso(req, "usuarios:gestionar");
  return ok(await listarInvitaciones(empresa.id));
});

/**
 * Invita un correo a la empresa activa con un rol. Devuelve el enlace de la
 * invitación; la persona entra con ese mismo correo (verificado) y queda
 * agregada automáticamente.
 */
export const POST = ruta(async (req) => {
  const actor = exigirUsuario(await exigirPermiso(req, "usuarios:gestionar"));
  const datos = invitacionNueva.parse(await leerJson(req));
  const inv = await invitar(actor.empresa.id, datos, actor.id);
  const origen = process.env.APP_BASE_URL || new URL(req.url).origin;
  return ok({ ...inv, enlace: `${origen}/invitacion/${inv.token}`, empresa: actor.empresa.nombre }, { estado: 201 });
});
