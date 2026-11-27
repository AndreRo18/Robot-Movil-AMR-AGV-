import { ok, ruta } from "@/lib/api";
import { exigirPermiso } from "@/lib/sesion";
import { listarUsuarios } from "@/lib/repos/usuarios";

export const GET = ruta(async (req) => {
  await exigirPermiso(req, "usuarios:gestionar");
  return ok(await listarUsuarios());
});
