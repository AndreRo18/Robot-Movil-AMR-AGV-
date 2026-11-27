"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, datosFormulario, ErrorCliente } from "@/lib/cliente";

const ROLES: Array<[string, string]> = [
  ["admin", "Administrador"],
  ["supervisor", "Supervisor de bodega"],
  ["operador", "Operador"],
  ["consulta", "Consulta"],
];

function mensajeDe(e: unknown) {
  return e instanceof ErrorCliente ? e.message : "No se pudo conectar con el servidor";
}

export function EditorUsuario({ id, rol, activo, esYo }: { id: number; rol: string; activo: boolean; esYo: boolean }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string>();

  async function guardar(cambios: { rol?: string; activo?: boolean }) {
    setOcupado(true);
    setError(undefined);
    try {
      await api("PATCH", `/api/v1/usuarios/${id}`, cambios);
      router.refresh();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <select aria-label="Rol" defaultValue={rol} disabled={ocupado || esYo} onChange={(e) => guardar({ rol: e.target.value })}>
        {ROLES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
      {!esYo && (
        <button className="boton" data-variante={activo ? "peligro" : "secundario"} disabled={ocupado} onClick={() => guardar({ activo: !activo })}>
          {activo ? "Desactivar" : "Reactivar"}
        </button>
      )}
      {esYo && <span className="chico secundario">Tu cuenta</span>}
      {error && <span className="campo-error">{error}</span>}
    </div>
  );
}

export function FormEquipo() {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string>();
  const [nueva, setNueva] = useState<{ dispositivo: string; clave: string }>();

  return (
    <div className="pila" style={{ gap: 12 }}>
      <form
        className="formulario"
        onSubmit={async (ev) => {
          ev.preventDefault();
          const form = ev.currentTarget;
          setOcupado(true);
          setError(undefined);
          try {
            const r = await api<{ dispositivo: string; clave: string }>("POST", "/api/v1/api-keys", datosFormulario(form));
            setNueva(r);
            form.reset();
            router.refresh();
          } catch (e) {
            setError(mensajeDe(e));
          } finally {
            setOcupado(false);
          }
        }}
      >
        <label className="campo">
          <span>Equipo</span>
          <input name="dispositivo" required placeholder="AGV-CG-01" />
          <span className="campo-ayuda">Código que aparecerá en el historial</span>
        </label>
        <label className="campo" style={{ gridColumn: "span 2" }}>
          <span>Descripción</span>
          <input name="nombre" required placeholder="AGV de almacenamiento, zona de congelados" />
        </label>
        <div className="formulario-acciones">
          <button className="boton" type="submit" disabled={ocupado}>{ocupado ? "Creando…" : "Crear clave"}</button>
          {error && <span className="campo-error">{error}</span>}
        </div>
      </form>
      {nueva && (
        <div className="aviso" data-tono="advertencia" role="status">
          Clave de <strong>{nueva.dispositivo}</strong>. Cópiala ahora y guárdala en el equipo: no se volverá a mostrar.
          <code className="clave-generada">{nueva.clave}</code>
        </div>
      )}
    </div>
  );
}

export function RevocarClave({ id, dispositivo }: { id: number; dispositivo: string }) {
  const router = useRouter();
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState<string>();

  if (!confirmar) {
    return <button className="boton" data-variante="peligro" onClick={() => setConfirmar(true)}>Revocar</button>;
  }
  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <span className="chico">¿{dispositivo} dejará de operar?</span>
      <button
        className="boton"
        data-variante="peligro"
        onClick={async () => {
          try {
            await api("DELETE", `/api/v1/api-keys/${id}`);
            router.refresh();
          } catch (e) {
            setError(mensajeDe(e));
          }
        }}
      >
        Sí, revocar
      </button>
      <button className="boton" data-variante="secundario" onClick={() => setConfirmar(false)}>Cancelar</button>
      {error && <span className="campo-error">{error}</span>}
    </span>
  );
}
