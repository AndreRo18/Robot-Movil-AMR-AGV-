import { idNumerico, leerJson, ok, ruta } from "@/lib/api";
import { noEncontrado } from "@/lib/errores";
import { exigirPermiso, exigirUsuario } from "@/lib/sesion";
import { editarProducto, obtenerProducto } from "@/lib/repos/catalogo";
import { productoEdicion } from "@/lib/validacion";

export const GET = ruta<{ id: string }>(async (req, { id }) => {
  await exigirPermiso(req, "inventario:leer");
  const producto = await obtenerProducto(idNumerico(id));
  if (!producto) throw noEncontrado("El producto");
  return ok(producto);
});

/** Edita nombre, mínimos/máximos, vida útil o activa/desactiva. El SKU y la clase no cambian. */
export const PATCH = ruta<{ id: string }>(async (req, { id }) => {
  const actor = exigirUsuario(await exigirPermiso(req, "catalogo:gestionar"));
  const cambios = productoEdicion.parse(await leerJson(req));
  return ok(await editarProducto(idNumerico(id), cambios, actor.id));
});
