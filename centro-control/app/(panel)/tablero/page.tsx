import Link from "next/link";
import type { Metadata } from "next";
import { ocupacionZonas, resumen } from "@/lib/repos/inventario";
import { listar as listarAlertas } from "@/lib/repos/alertas";
import { listar as listarMovimientos } from "@/lib/repos/movimientos";
import { ETIQUETA, fechaHora, kg, n, n1, temperatura } from "@/lib/formato";
import { Encabezado, Panel, Severidad, TipoMovimiento, Vacio } from "@/components/ui";

export const metadata: Metadata = { title: "Tablero" };

export default async function Tablero() {
  const [r, zonas, alertas, movs] = await Promise.all([
    resumen(),
    ocupacionZonas(),
    listarAlertas(),
    listarMovimientos({ pagina: 1, por_pagina: 8 }),
  ]);

  return (
    <>
      <Encabezado
        titulo="Tablero"
        descripcion="Estado de la bodega en este momento: ocupación por zona, alertas que requieren acción y la actividad reciente de personas y equipos."
      />

      <div className="pila">
        <div className="indicadores">
          <div className="indicador">
            <div className="indicador-valor">{n1(r.ocupacion)}<small>%</small></div>
            <div className="indicador-etiqueta">Ocupación de racks · {n(r.ubicaciones_ocupadas)} de {n(r.ubicaciones)} posiciones</div>
          </div>
          <div className="indicador">
            <div className="indicador-valor">{n(r.estibas)}</div>
            <div className="indicador-etiqueta">Estibas almacenadas</div>
          </div>
          <div className="indicador">
            <div className="indicador-valor">{kg(r.peso_kg)}</div>
            <div className="indicador-etiqueta">Producto en bodega · {n(r.unidades)} unidades</div>
          </div>
          <div className="indicador" data-tono={r.alertas_criticas ? "critico" : undefined}>
            <div className="indicador-valor">{n(r.alertas_criticas)}</div>
            <div className="indicador-etiqueta">Alertas críticas · {n(r.alertas_advertencia)} advertencias</div>
          </div>
          <div className="indicador">
            <div className="indicador-valor">{n(r.movimientos_hoy)}</div>
            <div className="indicador-etiqueta">Movimientos hoy</div>
          </div>
        </div>

        <Panel titulo="Zonas" extra={<Link href="/ubicaciones" className="chico">Ver mapa de racks</Link>} sinCuerpo>
          <div className="zonas">
            {zonas.map((z) => (
              <Link
                key={z.codigo}
                href={`/ubicaciones?zona=${z.codigo}`}
                className="zona"
                style={{ ["--color-zona" as string]: z.color }}
              >
                <span className="zona-banda" aria-hidden />
                <span>
                  <span className="zona-nombre">{z.nombre}</span>
                  <br />
                  <span className="zona-temp">{ETIQUETA.zonaTipo[z.tipo]} · {temperatura(z.temp_min, z.temp_max)}</span>
                </span>
                <span className="barra" role="img" aria-label={`${z.porcentaje}% ocupado`}>
                  <span style={{ width: `${z.porcentaje}%` }} />
                </span>
                <span className="num">
                  <strong>{n1(z.porcentaje)} %</strong>
                  <br />
                  <span className="chico secundario">{z.ocupadas}/{z.ubicaciones}</span>
                </span>
              </Link>
            ))}
          </div>
        </Panel>

        <div className="rejilla-2">
          <Panel titulo="Alertas" extra={<Link href="/alertas" className="chico">Ver todas ({alertas.length})</Link>} sinCuerpo>
            {alertas.length === 0 ? (
              <Vacio titulo="Sin alertas">El stock está dentro de los mínimos y no hay lotes por vencer.</Vacio>
            ) : (
              <ul className="alertas">
                {alertas.slice(0, 6).map((a) => (
                  <li key={a.id} className="alerta" data-severidad={a.severidad}>
                    <span className="alerta-marca" aria-hidden />
                    <span>
                      <span className="alerta-titulo">{a.titulo}</span>
                      <br />
                      <span className="alerta-detalle">{a.detalle}</span>
                    </span>
                    <Severidad severidad={a.severidad} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel titulo="Actividad reciente" extra={<Link href="/movimientos" className="chico">Historial completo</Link>} sinCuerpo>
            {movs.filas.length === 0 ? (
              <Vacio titulo="Aún no hay movimientos">Las entradas, traslados y salidas aparecerán aquí.</Vacio>
            ) : (
              <div className="tabla-marco">
                <table className="tabla">
                  <tbody>
                    {movs.filas.map((m) => (
                      <tr key={m.id}>
                        <td className="secundario">{fechaHora(m.creado)}</td>
                        <td><TipoMovimiento tipo={m.tipo} /></td>
                        <td>
                          <span className="codigo">{m.sku}</span>
                          <br />
                          <span className="secundario">{m.origen ?? "—"} → {m.destino ?? "—"}</span>
                        </td>
                        <td className="num">{n(m.cantidad)}</td>
                        <td className="secundario">{m.dispositivo ?? m.actor ?? ETIQUETA.actor[m.actor_tipo]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
