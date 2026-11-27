"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, datosFormulario, ErrorCliente } from "@/lib/cliente";

type Categoria = { id: number; nombre: string };

function useEnvio() {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ tono: string; texto: string; campos?: Record<string, string> }>();
  async function ejecutar(fn: () => Promise<string>) {
    setOcupado(true);
    setAviso(undefined);
    try {
      setAviso({ tono: "correcto", texto: await fn() });
      router.refresh();
      return true;
    } catch (e) {
      const ec = e instanceof ErrorCliente ? e : null;
      setAviso({
        tono: "critico",
        texto: ec?.message ?? "No se pudo conectar con el servidor",
        campos: Object.fromEntries((ec?.detalles ?? []).map((d) => [d.campo, d.mensaje])),
      });
      return false;
    } finally {
      setOcupado(false);
    }
  }
  return { ocupado, aviso, ejecutar };
}

export function FormProducto({ categorias }: { categorias: Categoria[] }) {
  const { ocupado, aviso, ejecutar } = useEnvio();
  const err = (c: string) => aviso?.campos?.[c] && <span className="campo-error">{aviso.campos[c]}</span>;

  return (
    <form
      className="formulario"
      noValidate
      onSubmit={async (ev) => {
        ev.preventDefault();
        const form = ev.currentTarget;
        const ok = await ejecutar(async () => {
          const p = await api<{ sku: string }>("POST", "/api/v1/productos", datosFormulario(form));
          return `Producto ${p.sku} creado.`;
        });
        if (ok) form.reset();
      }}
    >
      <label className="campo"><span>SKU</span><input name="sku" required placeholder="CG-PEC" />{err("sku")}</label>
      <label className="campo ancho" style={{ gridColumn: "span 2" }}><span>Nombre</span><input name="nombre" required />{err("nombre")}</label>
      <label className="campo">
        <span>Temperatura</span>
        <select name="clase_temperatura" defaultValue="CONGELADO">
          <option value="CONGELADO">Congelado</option>
          <option value="REFRIGERADO">Refrigerado</option>
          <option value="SECO">Seco</option>
        </select>
      </label>
      <label className="campo">
        <span>Categoría</span>
        <select name="categoria_id" defaultValue="">
          <option value="">Sin categoría</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </label>
      <label className="campo">
        <span>Unidad</span>
        <select name="unidad" defaultValue="CANASTILLA">
          <option value="CANASTILLA">Canastilla</option>
          <option value="CAJA">Caja</option>
          <option value="UNIDAD">Unidad</option>
          <option value="KG">Kilogramo</option>
        </select>
      </label>
      <label className="campo"><span>Peso por unidad (kg)</span><input name="peso_unidad_kg" type="number" step="0.001" min={0} />{err("peso_unidad_kg")}</label>
      <label className="campo"><span>Vida útil (días)</span><input name="vida_util_dias" type="number" min={1} /></label>
      <label className="campo"><span>Stock mínimo</span><input name="stock_minimo" type="number" min={0} />{err("stock_minimo")}</label>
      <label className="campo"><span>Stock máximo</span><input name="stock_maximo" type="number" min={0} />{err("stock_maximo")}</label>
      <div className="formulario-acciones">
        <button className="boton" type="submit" disabled={ocupado}>{ocupado ? "Guardando…" : "Crear producto"}</button>
      </div>
      {aviso && <div className="aviso ancho" data-tono={aviso.tono} role="status">{aviso.texto}</div>}
    </form>
  );
}

type Editable = { id: number; stock_minimo: number; stock_maximo: number | null; activo: boolean };

export function EditorLimites({ producto }: { producto: Editable }) {
  const { ocupado, aviso, ejecutar } = useEnvio();
  const [min, setMin] = useState(String(producto.stock_minimo));
  const [max, setMax] = useState(producto.stock_maximo == null ? "" : String(producto.stock_maximo));
  const cambiado = min !== String(producto.stock_minimo) || max !== (producto.stock_maximo == null ? "" : String(producto.stock_maximo));

  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <input aria-label="Mínimo" type="number" min={0} value={min} onChange={(e) => setMin(e.target.value)} style={{ width: 76 }} />
      <input aria-label="Máximo" type="number" min={0} value={max} placeholder="—" onChange={(e) => setMax(e.target.value)} style={{ width: 76 }} />
      {cambiado && (
        <button
          className="boton"
          disabled={ocupado}
          onClick={() =>
            ejecutar(async () => {
              await api("PATCH", `/api/v1/productos/${producto.id}`, {
                stock_minimo: Number(min),
                stock_maximo: max === "" ? null : Number(max),
              });
              return "Guardado";
            })
          }
        >
          Guardar
        </button>
      )}
      <button
        className="boton"
        data-variante={producto.activo ? "peligro" : "secundario"}
        disabled={ocupado}
        onClick={() =>
          ejecutar(async () => {
            await api("PATCH", `/api/v1/productos/${producto.id}`, { activo: !producto.activo });
            return producto.activo ? "Desactivado" : "Activado";
          })
        }
      >
        {producto.activo ? "Desactivar" : "Activar"}
      </button>
      {aviso?.tono === "critico" && <span className="campo-error">{aviso.texto}</span>}
    </div>
  );
}
