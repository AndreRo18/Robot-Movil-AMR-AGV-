import type { Metadata } from "next";
import { listarUsuarios } from "@/lib/repos/usuarios";
import { usuarioDePagina } from "@/lib/pagina";
import { DESCRIPCION_ROL, NOMBRE_ROL, ROLES } from "@/lib/permisos";
import { hace } from "@/lib/formato";
import { Encabezado, Insignia, Panel, SinAcceso } from "@/components/ui";
import { EditorUsuario } from "@/components/Administracion";

export const metadata: Metadata = { title: "Usuarios y roles" };

export default async function Usuarios() {
  const yo = await usuarioDePagina();
  if (!yo.puede("usuarios:gestionar")) return <SinAcceso />;
  const usuarios = await listarUsuarios();

  return (
    <>
      <Encabezado
        titulo="Usuarios y roles"
        descripcion="Las personas ingresan con Auth0. La primera vez quedan con rol de consulta; aquí les asignas el rol que corresponde a su trabajo."
      />
      <div className="pila">
        <Panel titulo="Qué puede hacer cada rol" sinCuerpo>
          <div className="tabla-marco">
            <table className="tabla">
              <tbody>
                {ROLES.map((r) => (
                  <tr key={r}><td style={{ width: 220 }}><strong>{NOMBRE_ROL[r]}</strong></td><td>{DESCRIPCION_ROL[r]}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel titulo="Personas" extra={<span className="chico secundario">{usuarios.length} cuentas</span>} sinCuerpo>
          <div className="tabla-marco">
            <table className="tabla">
              <thead><tr><th>Nombre</th><th>Correo</th><th>Último acceso</th><th>Estado</th><th>Rol</th></tr></thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.nombre}</strong></td>
                    <td>{u.email}</td>
                    <td className="secundario">{hace(u.ultimo_acceso)}</td>
                    <td>{u.activo ? <Insignia tono="correcto">Activo</Insignia> : <Insignia>Desactivado</Insignia>}</td>
                    <td><EditorUsuario id={u.id} rol={u.rol} activo={u.activo} esYo={u.id === yo.id} /></td>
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
