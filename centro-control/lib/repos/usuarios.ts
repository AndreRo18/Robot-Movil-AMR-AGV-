import "server-only";
import { consulta, unaFila } from "../db";
import { ErrorApi, noEncontrado } from "../errores";
import type { RolUsuario } from "../permisos";
import { generarClave } from "../sesion";
import { auditar } from "./auditoria";

export type Usuario = {
  id: number; email: string; nombre: string; rol: RolUsuario; activo: boolean;
  creado: string; ultimo_acceso: string;
};

export async function listarUsuarios() {
  return consulta<Usuario>(
    `SELECT id, email, nombre, rol, activo, creado, ultimo_acceso FROM usuarios ORDER BY activo DESC, nombre`,
  );
}

export async function editarUsuario(id: number, c: { rol?: RolUsuario; activo?: boolean }, quien: number) {
  const actual = await unaFila<Usuario>(`SELECT * FROM usuarios WHERE id = $1`, [id]);
  if (!actual) throw noEncontrado("El usuario");

  const pierdeAdmin = actual.rol === "admin" && ((c.rol && c.rol !== "admin") || c.activo === false);
  if (pierdeAdmin) {
    if (id === quien) {
      throw new ErrorApi(409, "AUTO_DEGRADACION", "No puedes quitarte tu propio rol de administrador");
    }
    const otros = await unaFila<{ n: number }>(
      `SELECT count(*)::int AS n FROM usuarios WHERE rol = 'admin' AND activo AND id <> $1`, [id],
    );
    if (!otros?.n) throw new ErrorApi(409, "ULTIMO_ADMIN", "Debe quedar al menos un administrador activo");
  }

  await consulta(
    `UPDATE usuarios SET rol = coalesce($2::rol_usuario, rol), activo = coalesce($3, activo) WHERE id = $1`,
    [id, c.rol ?? null, c.activo ?? null],
  );
  await auditar(quien, "usuario.editado", "usuarios", id, { antes: { rol: actual.rol, activo: actual.activo }, despues: c });
  return unaFila<Usuario>(
    `SELECT id, email, nombre, rol, activo, creado, ultimo_acceso FROM usuarios WHERE id = $1`, [id],
  );
}

// --- Claves de equipos ---------------------------------------------------------
export type ApiKey = {
  id: number; nombre: string; dispositivo: string; prefijo: string; activo: boolean;
  creado: string; ultimo_uso: string | null; creado_por: string | null;
};

export async function listarApiKeys() {
  return consulta<ApiKey>(
    `SELECT k.id, k.nombre, k.dispositivo, k.prefijo, k.activo, k.creado, k.ultimo_uso, u.nombre AS creado_por
     FROM api_keys k LEFT JOIN usuarios u ON u.id = k.creado_por
     ORDER BY k.activo DESC, k.dispositivo`,
  );
}

/** Crea la clave y la devuelve completa UNA sola vez. */
export async function crearApiKey(d: { nombre: string; dispositivo: string }, quien: number) {
  const { clave, prefijo, hash } = generarClave();
  const fila = await unaFila<{ id: number }>(
    `INSERT INTO api_keys (nombre, dispositivo, prefijo, hash, creado_por) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [d.nombre, d.dispositivo, prefijo, hash, quien],
  );
  await auditar(quien, "apikey.creada", "api_keys", fila!.id, { ...d, prefijo });
  return { id: fila!.id, ...d, prefijo, clave };
}

export async function revocarApiKey(id: number, quien: number) {
  const fila = await unaFila<{ id: number }>(
    `UPDATE api_keys SET activo = false WHERE id = $1 AND activo RETURNING id`, [id],
  );
  if (!fila) throw noEncontrado("La clave activa");
  await auditar(quien, "apikey.revocada", "api_keys", id);
}
