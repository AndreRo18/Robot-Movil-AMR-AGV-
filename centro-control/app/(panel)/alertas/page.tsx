import Link from "next/link";
import type { Metadata } from "next";
import { listar } from "@/lib/repos/alertas";
import { umbralesVencimiento } from "@/lib/repos/inventario";
import { plano } from "@/lib/pagina";
import { ETIQUETA } from "@/lib/formato";
import { Encabezado, Insignia, Panel, Severidad, Vacio } from "@/components/ui";

export const metadata: Metadata = { title: "Alertas" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const ACCION: Record<string, string> = {
  AGOTADO: "Programar producción o reposición",
  STOCK_BAJO: "Revisar el plan de producción",
  SOBRESTOCK: "Priorizar despacho",
  POR_VENCER: "Priorizar este lote en el despacho",
  VENCIDO: "Retirar y registrar la salida",
  ZONA_INCOMPATIBLE: "Trasladar de inmediato a su zona",
};

export default async function Alertas({ searchParams }: Props) {
  const sp = plano(await searchParams);
  const [todas, umbral] = await Promise.all([listar(), umbralesVencimiento()]);
  const filtradas = sp.severidad ? todas.filter((a) => a.severidad === sp.severidad) : todas;
  const cuenta = (s: string) => todas.filter((a) => a.severidad === s).length;

  return (
    <>
      <Encabezado
        titulo="Alertas"
        descripcion={`Se calculan en vivo a partir del stock y desaparecen solas cuando se corrige la causa. Un lote empieza a alertar ${umbral.alerta} días antes de vencer (informativa) y pasa a advertencia a los ${umbral.advertencia} días.`}
      />
      <nav className="pestanas" aria-label="Severidad">
        {[
          { v: "", t: `Todas (${todas.length})`, c: "var(--acero)" },
          { v: "CRITICA", t: `Críticas (${cuenta("CRITICA")})`, c: "var(--critico)" },
          { v: "ADVERTENCIA", t: `Advertencias (${cuenta("ADVERTENCIA")})`, c: "var(--advertencia)" },
          { v: "INFO", t: `Informativas (${cuenta("INFO")})`, c: "var(--info)" },
        ].map((p) => (
          <Link
            key={p.v}
            className="pestana"
            href={p.v ? `/alertas?severidad=${p.v}` : "/alertas"}
            aria-current={(sp.severidad ?? "") === p.v ? "page" : undefined}
            style={{ ["--color-zona" as string]: p.c }}
          >
            {p.t}
          </Link>
        ))}
      </nav>

      <Panel sinCuerpo>
        {filtradas.length === 0 ? (
          <Vacio titulo="No hay alertas en esta categoría" />
        ) : (
          <div className="tabla-marco">
            <table className="tabla">
              <thead>
                <tr><th>Severidad</th><th>Tipo</th><th>Qué pasa</th><th>Qué hacer</th><th /></tr>
              </thead>
              <tbody>
                {filtradas.map((a) => (
                  <tr key={a.id}>
                    <td><Severidad severidad={a.severidad} /></td>
                    <td><Insignia>{ETIQUETA.alerta[a.tipo]}</Insignia></td>
                    <td><strong>{a.titulo}</strong><br /><span className="secundario">{a.detalle}</span></td>
                    <td>{ACCION[a.tipo]}</td>
                    <td>
                      <Link className="chico" href={`/inventario?vista=detalle&sku=${a.sku}`}>Ver existencias</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
