"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, datosFormulario, ErrorCliente } from "@/lib/cliente";

type Opcion = { sku: string; nombre: string };

const AYUDA: Record<string, string> = {
  ENTRADA: "Ingreso de una estiba a una ubicación. Si el lote es nuevo, indica su fecha de producción.",
  SALIDA: "Retiro definitivo de la bodega (despacho, merma o devolución).",
  TRASLADO: "Movimiento entre ubicaciones; la estiba conserva su código.",
  AJUSTE: "Corrección por conteo físico. Usa un número negativo para descontar.",
};

export function FormMovimiento({ productos, puedeAjustar }: { productos: Opcion[]; puedeAjustar: boolean }) {
  const router = useRouter();
  const [tipo, setTipo] = useState("ENTRADA");
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<{ tono: string; texto: string; campos?: Record<string, string> }>();

  async function enviar(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const form = ev.currentTarget;
    setOcupado(true);
    setMensaje(undefined);
    try {
      const datos = datosFormulario(form);
      const m = await api<{ id: string; sku: string; cantidad: number }>("POST", "/api/v1/movimientos", datos);
      setMensaje({ tono: "correcto", texto: `Movimiento #${m.id} registrado: ${tipo.toLowerCase()} de ${m.cantidad} de ${m.sku}.` });
      form.reset();
      setTipo("ENTRADA");
      router.refresh();
    } catch (e) {
      if (e instanceof ErrorCliente) {
        const campos = Object.fromEntries((e.detalles ?? []).map((d) => [d.campo, d.mensaje]));
        setMensaje({ tono: "critico", texto: e.message, campos });
      } else {
        setMensaje({ tono: "critico", texto: "No se pudo conectar con el servidor" });
      }
    } finally {
      setOcupado(false);
    }
  }

  const err = (c: string) => mensaje?.campos?.[c] && <span className="campo-error">{mensaje.campos[c]}</span>;
  const usaOrigen = tipo === "SALIDA" || tipo === "TRASLADO";
  const usaDestino = tipo !== "SALIDA";

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <label className="campo">
        <span>Tipo</span>
        <select name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="ENTRADA">Entrada</option>
          <option value="SALIDA">Salida</option>
          <option value="TRASLADO">Traslado</option>
          {puedeAjustar && <option value="AJUSTE">Ajuste</option>}
        </select>
      </label>
      <label className="campo">
        <span>Producto</span>
        <select name="sku" required defaultValue="">
          <option value="" disabled>Elige…</option>
          {productos.map((p) => <option key={p.sku} value={p.sku}>{p.sku} · {p.nombre}</option>)}
        </select>
        {err("sku")}
      </label>
      <label className="campo">
        <span>Lote</span>
        <input name="lote" required placeholder="L261127-1" />
        {err("lote")}
      </label>
      <label className="campo">
        <span>Cantidad</span>
        <input name="cantidad" type="number" required step={1} />
        {err("cantidad")}
      </label>
      {usaOrigen && (
        <label className="campo">
          <span>Origen</span>
          <input name="origen" required placeholder="CG-R01-N1-P01" />
          {err("origen")}
        </label>
      )}
      {usaDestino && (
        <label className="campo">
          <span>{tipo === "AJUSTE" ? "Ubicación" : "Destino"}</span>
          <input name="destino" required placeholder="DSP-M1" />
          {err("destino")}
        </label>
      )}
      <label className="campo">
        <span>Estiba</span>
        <input name="estiba" placeholder="EST-00031" />
      </label>
      <label className="campo">
        <span>Referencia</span>
        <input name="referencia" placeholder="Orden o despacho" />
      </label>
      {tipo === "ENTRADA" && (
        <label className="campo">
          <span>Producción (lote nuevo)</span>
          <input name="fecha_produccion" type="date" />
        </label>
      )}
      <label className="campo ancho">
        <span>Motivo {tipo === "AJUSTE" ? "(obligatorio)" : "(opcional)"}</span>
        <input name="motivo" />
        {err("motivo")}
      </label>
      <div className="formulario-acciones">
        <button className="boton" type="submit" disabled={ocupado}>{ocupado ? "Registrando…" : "Registrar movimiento"}</button>
        <span className="campo-ayuda">{AYUDA[tipo]}</span>
      </div>
      {mensaje && <div className="aviso ancho" data-tono={mensaje.tono} role="status">{mensaje.texto}</div>}
    </form>
  );
}
