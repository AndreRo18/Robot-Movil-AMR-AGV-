import Link from "next/link";
import type { Metadata } from "next";
import { existencias, mapaZona, ocupacionZonas, umbralesVencimiento } from "@/lib/repos/inventario";
import { plano, usuarioDePagina } from "@/lib/pagina";
import { n1, temperatura } from "@/lib/formato";
import { Encabezado } from "@/components/ui";
import { MapaRacks } from "@/components/MapaRacks";

export const metadata: Metadata = { title: "Ubicaciones" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Ubicaciones({ searchParams }: Props) {
  const sp = plano(await searchParams);
  const usuario = await usuarioDePagina();
  const zonas = await ocupacionZonas();
  const zona = zonas.find((z) => z.codigo === sp.zona?.toUpperCase()) ?? zonas.find((z) => z.tipo === "CONGELADO") ?? zonas[0];

  if (!zona) {
    return <Encabezado titulo="Ubicaciones" descripcion="Aún no hay zonas creadas. Carga la estructura de la bodega con la migración inicial." />;
  }

  const [celdas, contenido, umbral] = await Promise.all([
    mapaZona(zona.codigo),
    existencias({ zona: zona.codigo }),
    umbralesVencimiento(),
  ]);

  return (
    <>
      <Encabezado
        titulo="Ubicaciones"
        descripcion="Vista frontal de cada rack: tres niveles de 220 cm de alto, de arriba hacia abajo. Toca una posición para ver la estiba que contiene."
      />
      <nav className="pestanas" aria-label="Zonas">
        {zonas.map((z) => (
          <Link
            key={z.codigo}
            className="pestana"
            href={`/ubicaciones?zona=${z.codigo}`}
            aria-current={z.codigo === zona.codigo ? "page" : undefined}
            style={{ ["--color-zona" as string]: z.color }}
          >
            {z.nombre} · {n1(z.porcentaje)} %
          </Link>
        ))}
      </nav>
      <p className="secundario chico" style={{ marginBottom: 16 }}>
        {zona.nombre}{temperatura(zona.temp_min, zona.temp_max) && ` · ${temperatura(zona.temp_min, zona.temp_max)}`} · {zona.ocupadas} de {zona.ubicaciones} posiciones ocupadas
      </p>
      <MapaRacks
        key={zona.codigo}
        celdas={celdas}
        existencias={contenido}
        color={zona.color}
        inicial={sp.celda?.toUpperCase()}
        puedeGestionar={usuario.puede("ubicaciones:gestionar")}
        diasAdvertencia={umbral.advertencia}
      />
    </>
  );
}
