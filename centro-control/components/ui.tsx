import type { ReactNode } from "react";
import { ETIQUETA, TONO_ESTADO, TONO_SEVERIDAD } from "@/lib/formato";

export function Encabezado({ titulo, descripcion, acciones }: { titulo: string; descripcion?: string; acciones?: ReactNode }) {
  return (
    <header className="encabezado">
      <div>
        <h1>{titulo}</h1>
        {descripcion && <p>{descripcion}</p>}
      </div>
      {acciones}
    </header>
  );
}

export function Panel({ titulo, extra, children, sinCuerpo }: { titulo?: string; extra?: ReactNode; children: ReactNode; sinCuerpo?: boolean }) {
  return (
    <section className="panel">
      {titulo && (
        <div className="panel-cabeza">
          <h2>{titulo}</h2>
          {extra}
        </div>
      )}
      {sinCuerpo ? children : <div className="panel-cuerpo">{children}</div>}
    </section>
  );
}

export function Insignia({ tono, children }: { tono?: string; children: ReactNode }) {
  return <span className="insignia" data-tono={tono}>{children}</span>;
}

export const Clase = ({ clase }: { clase: string }) => <Insignia tono={clase}>{ETIQUETA.clase[clase] ?? clase}</Insignia>;
export const Estado = ({ estado }: { estado: string }) => <Insignia tono={TONO_ESTADO[estado]}>{ETIQUETA.estado[estado]}</Insignia>;
export const Severidad = ({ severidad }: { severidad: string }) => (
  <Insignia tono={TONO_SEVERIDAD[severidad]}>{ETIQUETA.severidad[severidad]}</Insignia>
);

export function TipoMovimiento({ tipo }: { tipo: string }) {
  return <span className="mov-tipo" data-tipo={tipo}>{ETIQUETA.movimiento[tipo] ?? tipo}</span>;
}

export function Vacio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="vacio">
      <strong>{titulo}</strong>
      {children}
    </div>
  );
}

/** Barra de nivel: relleno = cantidad; marca vertical = mínimo. Escala hasta el máximo (o 1,5× mínimo). */
export function Nivel({ cantidad, minimo, maximo, estado }: { cantidad: number; minimo: number; maximo: number | null; estado: string }) {
  const tope = Math.max(maximo ?? minimo * 1.5, cantidad, 1);
  return (
    <div className="nivel" data-estado={estado}>
      <div className="nivel-barra" aria-hidden>
        <span style={{ width: `${Math.min(100, (cantidad / tope) * 100)}%` }} />
        {minimo > 0 && <i style={{ left: `${(minimo / tope) * 100}%` }} />}
      </div>
    </div>
  );
}

export function SinAcceso() {
  return (
    <Panel>
      <Vacio titulo="Tu rol no tiene acceso a esta sección">
        Pide a un administrador que revise tu rol en Administración › Usuarios.
      </Vacio>
    </Panel>
  );
}
