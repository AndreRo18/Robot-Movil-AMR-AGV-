import Link from "next/link";
import type { Metadata } from "next";
import { existencias, stockPorProducto } from "@/lib/repos/inventario";
import { plano } from "@/lib/pagina";
import { filtrosExistencias, filtrosStock } from "@/lib/validacion";
import { ETIQUETA, fecha, fechaHora, kg, n } from "@/lib/formato";
import { Clase, Encabezado, Estado, Insignia, Nivel, Panel, Vacio } from "@/components/ui";

export const metadata: Metadata = { title: "Inventario" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Inventario({ searchParams }: Props) {
  const sp = plano(await searchParams);
  const detalle = sp.vista === "detalle";

  return (
    <>
      <Encabezado
        titulo="Inventario"
        descripcion={detalle
          ? "Cada estiba con su lote y ubicación, en el orden en que debe despacharse: primero la que entró antes (FIFO) y, a igual fecha, la que vence antes (FEFO)."
          : "Stock consolidado por producto frente a su mínimo y máximo. La línea vertical de cada barra marca el mínimo."}
      />
      <nav className="pestanas" aria-label="Vista">
        <Link className="pestana" href="/inventario" aria-current={!detalle ? "page" : undefined} style={{ ["--color-zona" as string]: "var(--accion)" }}>Por producto</Link>
        <Link className="pestana" href="/inventario?vista=detalle" aria-current={detalle ? "page" : undefined} style={{ ["--color-zona" as string]: "var(--accion)" }}>Por lote y ubicación</Link>
      </nav>
      {detalle ? <VistaDetalle sp={sp} /> : <VistaProducto sp={sp} />}
    </>
  );
}

async function VistaProducto({ sp }: { sp: Record<string, string> }) {
  const f = filtrosStock.safeParse(sp);
  const filtros = f.success ? f.data : {};
  const filas = await stockPorProducto(filtros);

  return (
    <Panel sinCuerpo>
      <form className="filtros" method="get">
        <label className="campo">
          <span>Buscar</span>
          <input name="q" defaultValue={sp.q} placeholder="SKU o nombre" />
        </label>
        <label className="campo">
          <span>Temperatura</span>
          <select name="clase" defaultValue={sp.clase ?? ""}>
            <option value="">Todas</option>
            {Object.entries(ETIQUETA.clase).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </label>
        <label className="campo">
          <span>Estado</span>
          <select name="estado" defaultValue={sp.estado ?? ""}>
            <option value="">Todos</option>
            {Object.entries(ETIQUETA.estado).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </label>
        <button className="boton" type="submit">Filtrar</button>
        {Object.keys(sp).length > 0 && <Link className="chico" href="/inventario">Quitar filtros</Link>}
      </form>

      {filas.length === 0 ? (
        <Vacio titulo="Ningún producto coincide con los filtros" />
      ) : (
        <div className="tabla-marco">
          <table className="tabla">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Temperatura</th>
                <th className="num">Cantidad</th>
                <th>Nivel</th>
                <th className="num">Mín. / Máx.</th>
                <th className="num">Peso</th>
                <th className="num">Estibas</th>
                <th>Próximo vencimiento</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((s) => (
                <tr key={s.producto_id}>
                  <td>
                    <Link href={`/inventario?vista=detalle&sku=${s.sku}`} className="codigo">{s.sku}</Link>
                    <br />
                    {s.producto}
                  </td>
                  <td><Clase clase={s.clase_temperatura} /></td>
                  <td className="num"><strong>{n(s.cantidad)}</strong> <span className="secundario">{ETIQUETA.unidad[s.unidad]}</span></td>
                  <td><Nivel cantidad={s.cantidad} minimo={s.stock_minimo} maximo={s.stock_maximo} estado={s.estado} /></td>
                  <td className="num secundario">{n(s.stock_minimo)} / {n(s.stock_maximo)}</td>
                  <td className="num">{kg(s.peso_kg)}</td>
                  <td className="num">{n(s.estibas)}</td>
                  <td>{fecha(s.proximo_vencimiento)}</td>
                  <td><Estado estado={s.estado} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

async function VistaDetalle({ sp }: { sp: Record<string, string> }) {
  const f = filtrosExistencias.safeParse(sp);
  const filas = await existencias(f.success ? f.data : {});

  return (
    <Panel sinCuerpo>
      <form className="filtros" method="get">
        <input type="hidden" name="vista" value="detalle" />
        <label className="campo"><span>SKU</span><input name="sku" defaultValue={sp.sku} placeholder="CG-ALA" /></label>
        <label className="campo"><span>Zona</span><input name="zona" defaultValue={sp.zona} placeholder="CG, RF, SC…" /></label>
        <label className="campo"><span>Ubicación</span><input name="ubicacion" defaultValue={sp.ubicacion} placeholder="CG-R01-N1-P01" /></label>
        <label className="campo"><span>Lote</span><input name="lote" defaultValue={sp.lote} /></label>
        <button className="boton" type="submit">Filtrar</button>
        <Link className="chico" href="/inventario?vista=detalle">Quitar filtros</Link>
      </form>

      {filas.length === 0 ? (
        <Vacio titulo="No hay existencias con esos filtros" />
      ) : (
        <div className="tabla-marco">
          <table className="tabla">
            <thead>
              <tr>
                <th className="num">Orden</th>
                <th>Producto</th>
                <th>Lote</th>
                <th>Vence</th>
                <th>Ubicación</th>
                <th>Estiba</th>
                <th className="num">Cantidad</th>
                <th className="num">Peso</th>
                <th>Ingreso</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((e) => (
                <tr key={e.id}>
                  <td className="num secundario">{e.orden_despacho}</td>
                  <td><span className="codigo">{e.sku}</span><br />{e.producto}</td>
                  <td className="codigo">{e.lote}</td>
                  <td>
                    {fecha(e.fecha_vencimiento)}
                    {e.dias_para_vencer < 0 && <><br /><Insignia tono="critico">Vencido</Insignia></>}
                    {e.dias_para_vencer >= 0 && e.dias_para_vencer <= 90 && <><br /><Insignia tono={e.dias_para_vencer <= 30 ? "advertencia" : undefined}>{e.dias_para_vencer === 0 ? "Vence hoy" : `${e.dias_para_vencer} días`}</Insignia></>}
                  </td>
                  <td><Link className="codigo" href={`/ubicaciones?zona=${e.zona_codigo}&celda=${e.ubicacion}`}>{e.ubicacion}</Link><br /><span className="secundario">{e.zona}</span></td>
                  <td className="codigo">{e.estiba_codigo || "—"}</td>
                  <td className="num"><strong>{n(e.cantidad)}</strong></td>
                  <td className="num">{kg(e.peso_kg)}</td>
                  <td className="secundario">{fechaHora(e.fecha_ingreso)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
