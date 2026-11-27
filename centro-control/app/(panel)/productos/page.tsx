import type { Metadata } from "next";
import { listarCategorias, listarProductos } from "@/lib/repos/catalogo";
import { usuarioDePagina } from "@/lib/pagina";
import { ETIQUETA, n } from "@/lib/formato";
import { Clase, Encabezado, Insignia, Panel } from "@/components/ui";
import { EditorLimites, FormProducto } from "@/components/Catalogo";

export const metadata: Metadata = { title: "Productos" };

export default async function Productos() {
  const usuario = await usuarioDePagina();
  const gestiona = usuario.puede("catalogo:gestionar");
  const [productos, categorias] = await Promise.all([listarProductos(usuario.empresa.id, gestiona), listarCategorias(usuario.empresa.id)]);

  return (
    <>
      <Encabezado
        empresa={usuario.empresa.nombre}
        titulo="Productos"
        descripcion="Catálogo de referencias. La clase de temperatura define en qué zonas se puede guardar cada producto; los mínimos y máximos alimentan las alertas."
      />
      <div className="pila">
        {gestiona && (
          <Panel titulo="Nuevo producto" icono="mas">
            <FormProducto categorias={categorias} />
          </Panel>
        )}
        <Panel titulo="Catálogo" icono="productos" extra={<span className="chico secundario">{productos.length} referencias</span>} sinCuerpo>
          <div className="tabla-marco">
            <table className="tabla">
              <thead>
                <tr>
                  <th>SKU</th><th>Nombre</th><th>Categoría</th><th>Temperatura</th><th>Unidad</th>
                  <th className="num">Peso</th><th className="num">Vida útil</th>
                  <th>{gestiona ? "Mínimo · máximo" : "Mín. / Máx."}</th>
                </tr>
              </thead>
              <tbody>
                {productos.map((p) => (
                  <tr key={p.id} style={p.activo ? undefined : { opacity: 0.6 }}>
                    <td className="codigo">{p.sku}{!p.activo && <><br /><Insignia>Inactivo</Insignia></>}</td>
                    <td>{p.nombre}</td>
                    <td>{p.categoria ?? "—"}</td>
                    <td><Clase clase={p.clase_temperatura} /></td>
                    <td>{ETIQUETA.unidad[p.unidad]}</td>
                    <td className="num">{p.peso_unidad_kg} kg</td>
                    <td className="num">{p.vida_util_dias ? `${p.vida_util_dias} días` : "—"}</td>
                    <td>
                      {gestiona
                        ? <EditorLimites producto={p} />
                        : `${n(p.stock_minimo)} / ${n(p.stock_maximo)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </>
  );
}
