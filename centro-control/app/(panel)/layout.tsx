import { redirect } from "next/navigation";
import Link from "next/link";
import { auth0 } from "@/lib/auth0";
import { usuarioActual } from "@/lib/sesion";
import { NOMBRE_ROL, puede } from "@/lib/permisos";
import { unaFila } from "@/lib/db";
import { Navegacion } from "@/components/Navegacion";

export const dynamic = "force-dynamic";

export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  if (!(await auth0.getSession())) redirect("/auth/login");
  const usuario = await usuarioActual();

  if (!usuario) {
    return (
      <main className="ingreso-acceso" style={{ margin: "10vh auto" }}>
        <h1>Tu cuenta está desactivada</h1>
        <p className="secundario">Un administrador debe reactivarla para que vuelvas a ingresar.</p>
        <a className="boton" data-variante="secundario" href="/auth/logout">Cerrar sesión</a>
      </main>
    );
  }

  const criticas = await unaFila<{ n: number }>(`SELECT count(*)::int AS n FROM v_alertas WHERE severidad = 'CRITICA'`);

  const grupos = [
    {
      titulo: "Operación",
      enlaces: [
        { href: "/tablero", texto: "Tablero" },
        { href: "/inventario", texto: "Inventario" },
        { href: "/ubicaciones", texto: "Ubicaciones" },
        { href: "/alertas", texto: "Alertas", contador: criticas?.n ?? 0 },
        { href: "/movimientos", texto: "Movimientos" },
      ],
    },
    {
      titulo: "Catálogo",
      enlaces: [{ href: "/productos", texto: "Productos" }],
    },
    ...(puede(usuario.rol, "usuarios:gestionar")
      ? [{
          titulo: "Administración",
          enlaces: [
            { href: "/admin/usuarios", texto: "Usuarios y roles" },
            { href: "/admin/equipos", texto: "Equipos y claves" },
          ],
        }]
      : []),
  ];

  return (
    <div className="app">
      <aside className="lateral">
        <Link href="/tablero" className="marca">
          <span className="termometro" aria-hidden><span /><span /><span /></span>
          <span>
            <span className="marca-nombre">Centro de Control</span>
            <br />
            <span className="marca-sub">Bodega de cadena de frío</span>
          </span>
        </Link>
        <Navegacion grupos={grupos} />
        <div className="lateral-pie">
          <strong>{usuario.nombre}</strong>
          <span>{NOMBRE_ROL[usuario.rol]}</span>
          <br />
          <a href="/auth/logout">Cerrar sesión</a>
        </div>
      </aside>
      <main className="contenido">{children}</main>
    </div>
  );
}
