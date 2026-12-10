"use client";

import { useState, type FormEvent } from "react";
import { api, datosFormulario } from "@/lib/cliente";

const SECTORES = ["Avícola", "Lácteos", "Cárnicos", "Frutas y verduras", "Pesca y mariscos", "Farmacéutico", "Alimentos procesados", "Otro"];

/** Quien entra sin empresa registra la suya y queda como administrador (como en PyxisBot). */
export function RegistroEmpresa({ habilitado }: { habilitado: boolean }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setOcupado(true);
    try {
      await api("POST", "/api/v1/registro-empresa", datosFormulario(e.currentTarget));
      window.location.href = "/tablero";
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar la empresa");
      setOcupado(false);
    }
  }

  return (
    <form className="registro-empresa" onSubmit={enviar}>
      <label className="campo">
        <span>Nombre de la empresa</span>
        <input name="nombre" required minLength={2} maxLength={120} autoComplete="organization" disabled={!habilitado || ocupado} placeholder="Ej.: Avícola del Valle S.A.S." />
      </label>
      <div className="registro-empresa-fila">
        <label className="campo">
          <span>NIT <span className="secundario">(opcional)</span></span>
          <input name="nit" maxLength={30} disabled={!habilitado || ocupado} placeholder="900123456-7" />
        </label>
        <label className="campo">
          <span>Sector <span className="secundario">(opcional)</span></span>
          <select name="sector" defaultValue="" disabled={!habilitado || ocupado}>
            <option value="">Elegir…</option>
            {SECTORES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <p className="chico secundario">
        Se crea tu bodega con las zonas estándar (recepción, congelados, refrigerados, secos, caducados y despacho) y
        quedas como administrador: luego invitas a tu equipo y registras tus robots.
      </p>
      {error && <p className="campo-error" role="alert">{error}</p>}
      <button className="boton" type="submit" disabled={!habilitado || ocupado}>
        {ocupado ? "Creando tu bodega…" : "Registrar mi empresa"}
      </button>
    </form>
  );
}
