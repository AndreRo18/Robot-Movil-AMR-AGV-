import "server-only";
import { cache } from "react";
import { createHash, randomBytes } from "node:crypto";
import { auth0 } from "./auth0";
import { unaFila } from "./db";
import { noAutenticado, sinPermiso, ErrorApi } from "./errores";
import { puede, type Permiso, type RolUsuario } from "./permisos";

export type ActorUsuario = {
  tipo: "USUARIO";
  id: number;
  rol: RolUsuario;
  nombre: string;
  email: string;
};

export type ActorEquipo = {
  tipo: "ROBOT";
  apiKeyId: number;
  rol: "equipo";
  nombre: string;
  dispositivo: string;
};

export type Actor = ActorUsuario | ActorEquipo;

const PREFIJO_CLAVE = "ccb_";

export function hashClave(clave: string) {
  return createHash("sha256").update(clave).digest("hex");
}

export function generarClave() {
  const clave = PREFIJO_CLAVE + randomBytes(32).toString("base64url");
  return { clave, prefijo: clave.slice(0, 12), hash: hashClave(clave) };
}

function correosAdmin() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Usuario del panel a partir de la sesión de Auth0. La primera vez que alguien
 * entra se crea su registro con rol "consulta" (o "admin" si su correo está
 * en ADMIN_EMAILS). Después, el rol solo cambia desde Administración.
 */
export const usuarioActual = cache(async (): Promise<ActorUsuario | null> => {
  const sesion = await auth0.getSession();
  if (!sesion?.user?.sub) return null;

  const { sub, email = "", name, nickname } = sesion.user as Record<string, string | undefined>;
  const correo = (email ?? "").toLowerCase();
  const rolInicial: RolUsuario = correosAdmin().includes(correo) ? "admin" : "consulta";

  const fila = await unaFila<{ id: number; rol: RolUsuario; nombre: string; email: string; activo: boolean }>(
    `INSERT INTO usuarios (auth0_sub, email, nombre, rol)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (auth0_sub) DO UPDATE
       SET email = EXCLUDED.email, ultimo_acceso = now()
     RETURNING id, rol, nombre, email, activo`,
    [sub, correo, name || nickname || correo || "Usuario", rolInicial],
  );

  if (!fila || !fila.activo) return null;
  return { tipo: "USUARIO", id: fila.id, rol: fila.rol, nombre: fila.nombre, email: fila.email };
});

/** Equipo autenticado con "Authorization: Bearer ccb_…". */
async function equipoDesdeCabecera(req: Request): Promise<ActorEquipo | null | undefined> {
  const cabecera = req.headers.get("authorization") ?? "";
  const m = cabecera.match(/^Bearer\s+(\S+)$/i);
  if (!m) return undefined; // no intentó autenticarse como equipo
  if (!m[1].startsWith(PREFIJO_CLAVE)) return null;

  const fila = await unaFila<{ id: number; nombre: string; dispositivo: string }>(
    `UPDATE api_keys SET ultimo_uso = now()
     WHERE hash = $1 AND activo
     RETURNING id, nombre, dispositivo`,
    [hashClave(m[1])],
  );
  if (!fila) return null;
  return { tipo: "ROBOT", apiKeyId: fila.id, rol: "equipo", nombre: fila.nombre, dispositivo: fila.dispositivo };
}

/** Resuelve quién hace la petición: equipo (API key) o usuario (sesión). */
export async function obtenerActor(req: Request): Promise<Actor | null> {
  const equipo = await equipoDesdeCabecera(req);
  if (equipo !== undefined) return equipo; // con cabecera Bearer no se usa la cookie
  return usuarioActual();
}

export async function exigirPermiso(req: Request, permiso: Permiso): Promise<Actor> {
  const actor = await obtenerActor(req);
  if (!actor) throw noAutenticado();
  if (!puede(actor.rol, permiso)) throw sinPermiso();
  return actor;
}

export function exigirUsuario(actor: Actor): ActorUsuario {
  if (actor.tipo !== "USUARIO") {
    throw new ErrorApi(403, "SOLO_USUARIOS", "Esta acción solo la puede hacer una persona");
  }
  return actor;
}
