import { z } from "zod";
import { leerJson, ok, ruta } from "@/lib/api";
import { exigirPermiso } from "@/lib/sesion";
import { bienvenida, responder } from "@/lib/asistente/responder";

const pregunta = z.object({
  pregunta: z.string().trim().min(1, "Escribe una pregunta").max(300, "Máximo 300 caracteres"),
});

/**
 * Asistente de bodega: responde preguntas en español con los datos de la empresa activa
 * (ubicaciones, vencimientos, espacio, stock, despacho, alertas y movimientos).
 * Funciona por reglas, sin IA: no envía datos a servicios externos.
 */
export const POST = ruta(async (req) => {
  const actor = await exigirPermiso(req, "inventario:leer");
  const { pregunta: texto } = pregunta.parse(await leerJson(req));
  return ok(await responder(texto, { id: actor.empresa.id, nombre: actor.empresa.nombre }));
});

/** Saludo inicial con preguntas sugeridas armadas con los datos de la empresa. */
export const GET = ruta(async (req) => {
  const actor = await exigirPermiso(req, "inventario:leer");
  const nombre = actor.tipo === "USUARIO" ? actor.nombre.split(" ")[0] : actor.dispositivo ?? "equipo";
  return ok(await bienvenida({ id: actor.empresa.id, nombre: actor.empresa.nombre }, nombre));
});
