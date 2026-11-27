"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Enlace = { href: string; texto: string; contador?: number };
type Grupo = { titulo: string; enlaces: Enlace[] };

export function Navegacion({ grupos }: { grupos: Grupo[] }) {
  const ruta = usePathname();
  return (
    <nav className="menu" aria-label="Secciones">
      {grupos.map((g) => (
        <div key={g.titulo} style={{ display: "contents" }}>
          <div className="menu-grupo">{g.titulo}</div>
          {g.enlaces.map((e) => (
            <Link key={e.href} href={e.href} aria-current={ruta.startsWith(e.href) ? "page" : undefined}>
              {e.texto}
              {!!e.contador && <span className="menu-contador" aria-label={`${e.contador} críticas`}>{e.contador}</span>}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
