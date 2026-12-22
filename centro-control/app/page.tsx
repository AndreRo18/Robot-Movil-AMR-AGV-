import { redirect } from "next/navigation";
import { LogoNexor } from "@/components/marca/LogoNexor";
import { PlanoBodega } from "@/components/portada/PlanoBodega";
import { auth0 } from "@/lib/auth0";

// Portada pública de Nexor. Quien ya tiene sesión pasa directo al tablero.

const INGRESAR = "/auth/login?returnTo=/tablero";
const REGISTRAR = "/auth/login?returnTo=/tablero&screen_hint=signup";

// Palabras que rotan en el lema de la portada.
const LUGARES = ["bodega de frío", "almacén", "centro de distribución", "bodega de secos"];

const PILARES = [
  { color: "var(--congelado)", titulo: "Sabe qué hay", texto: "Cada estiba con su lote, su cliente y su posición, al instante." },
  { color: "var(--fefo)", titulo: "Saca primero lo que vence", texto: "FEFO automático y los caducados fuera del despacho." },
  { color: "#F2B705", titulo: "Mueve a los robots", texto: "Brazo, AMR y AGV reciben las órdenes de Nexor." },
  { color: "var(--refrigerado)", titulo: "Te responde en español", texto: "Pregúntale a la IA y confirma la orden con un toque." },
];

const CAPACIDADES = [
  {
    color: "var(--congelado)",
    titulo: "Inventario por lote y posición",
    texto: "Qué hay en cada posición de rack, de qué cliente es, de qué lote y cuándo vence. Lo que mueve un robot o un operario queda en el historial.",
  },
  {
    color: "var(--fefo)",
    titulo: "Despacho por FEFO",
    texto: "Lo que vence primero sale primero. Nexor avisa con tres meses de anticipación y separa los caducados para que no salgan a un cliente.",
  },
  {
    color: "#F2B705",
    titulo: "Robots coordinados",
    texto: "El brazo clasificador, el AMR y los AGV de cada zona reciben las órdenes de Nexor, y la simulación 3D muestra cada movimiento antes de llevarlo a planta.",
  },
  {
    color: "var(--refrigerado)",
    titulo: "IA de bodega",
    texto: "Pregunta en español «¿qué lote de alas sale primero?» o «despacha 40 muslos». La IA consulta el inventario real y prepara la orden; una persona la confirma.",
  },
  {
    color: "var(--despacho)",
    titulo: "Varias bodegas y clientes",
    texto: "Cada bodega es un espacio cerrado, con su equipo, sus clientes y sus robots. Un operador logístico ve la mercancía de cada cliente por separado.",
  },
];

const RECORRIDO = [
  { titulo: "Empaque", texto: "La estiba sale de la línea con su etiqueta GS1." },
  { titulo: "Brazo clasificador", texto: "Separa por zona y categoría con visión artificial." },
  { titulo: "AMR", texto: "Lleva la estiba por la estación de inventario." },
  { titulo: "Estación de inventario", texto: "Lee RFID y código, pesa y registra la entrada." },
  { titulo: "AGV de zona", texto: "La guarda en el rack que Nexor eligió por FEFO." },
  { titulo: "Despacho", texto: "Sale por el muelle con su lote y su cliente." },
];

const SECTORES = [
  { nombre: "Avícola y cárnicos", texto: "Producto fresco y congelado con vencimientos cortos." },
  { nombre: "Lácteos y helados", texto: "Cadena de frío estricta y rotación diaria." },
  { nombre: "Operadores logísticos", texto: "Mercancía de varios clientes en la misma bodega." },
  { nombre: "Alimentos y consumo masivo", texto: "Secos, empaques e insumos con control por lote." },
];

export default async function Portada() {
  if (await auth0.getSession()) redirect("/tablero");

  return (
    <div className="portada">
      <header className="portada-barra">
        <a href="/" aria-label="Nexor, inicio">
          <LogoNexor tamano={38} />
        </a>
        <nav aria-label="Secciones">
          <a href="#plano">Demostración</a>
          <a href="#que-hace">Qué hace</a>
          <a href="#sectores">Para quién</a>
        </nav>
        <div className="portada-acciones">
          <a className="portada-boton" data-variante="borde" href={INGRESAR}>Ingresar</a>
          <a className="portada-boton" href={REGISTRAR}>Registrar mi bodega</a>
        </div>
      </header>

      <main>
        <section className="portada-inicio">
          <h1>Del empaque al muelle, cada estiba bajo control.</h1>
          <p className="portada-lema">
            El cerebro de tu{" "}
            <span className="portada-rotador" aria-hidden>
              {LUGARES.map((l) => <span key={l}>{l}</span>)}
            </span>
            <span className="sr-only">bodega o almacén</span>
          </p>
          <div className="portada-inicio-texto">
            <p>
              Nexor ve cada estiba, decide qué sale primero y pone a trabajar a tus robots. Inventario por lote y ubicación, despacho por FEFO, alertas antes de que algo venza
              y el brazo clasificador, los AMR y los AGV en una sola pantalla, para cada bodega y para cada cliente que guarda mercancía en ella.
            </p>
            <div className="portada-acciones">
              <a className="portada-boton" data-tamano="grande" href={REGISTRAR}>Registrar mi bodega</a>
              <a className="portada-boton" data-variante="borde" data-tamano="grande" href="#plano">Ver la demostración</a>
            </div>
          </div>
          <ul className="portada-pilares" aria-label="Lo que hace Nexor por tu operación">
            {PILARES.map((p) => (
              <li key={p.titulo} style={{ ["--marca" as string]: p.color }}>
                <strong>{p.titulo}</strong>
                <span>{p.texto}</span>
              </li>
            ))}
          </ul>
        </section>

        <section id="plano" className="portada-plano" aria-labelledby="plano-encabezado">
          <div className="portada-seccion-cabeza">
            <h2 id="plano-encabezado">Da una orden y mira a los robots</h2>
            <p>Demostración con datos de ejemplo. En tu bodega, Nexor trabaja con tu inventario real y con tus robots.</p>
          </div>
          <PlanoBodega />
        </section>

        <section id="que-hace" className="portada-capacidades" aria-labelledby="que-hace-encabezado">
          <div className="portada-seccion-cabeza">
            <h2 id="que-hace-encabezado">Qué hace Nexor</h2>
            <p>Una plataforma para la operación diaria de la bodega, pensada para quien la dirige y para quien mueve la mercancía.</p>
          </div>
          <ul>
            {CAPACIDADES.map((c) => (
              <li key={c.titulo} style={{ ["--marca" as string]: c.color }}>
                <h3>{c.titulo}</h3>
                <p>{c.texto}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="portada-recorrido" aria-labelledby="recorrido-encabezado">
          <div className="portada-seccion-cabeza">
            <h2 id="recorrido-encabezado">El recorrido de una estiba</h2>
            <p>Cada paso queda registrado con hora, lote, ubicación y quién lo hizo: persona o robot.</p>
          </div>
          <ol>
            {RECORRIDO.map((r, i) => (
              <li key={r.titulo}>
                <span className="portada-paso" aria-hidden>{i + 1}</span>
                <h3>{r.titulo}</h3>
                <p>{r.texto}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="sectores" className="portada-sectores" aria-labelledby="sectores-encabezado">
          <div className="portada-seccion-cabeza">
            <h2 id="sectores-encabezado">Para bodegas que no pueden romper la cadena de frío</h2>
          </div>
          <dl>
            {SECTORES.map((s) => (
              <div key={s.nombre}>
                <dt>{s.nombre}</dt>
                <dd>{s.texto}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="portada-cierre" aria-labelledby="cierre-encabezado">
          <h2 id="cierre-encabezado">Registra tu bodega y empieza hoy.</h2>
          <p>
            Creas la cuenta, registras la bodega con sus zonas estándar e invitas a tu equipo por correo. Si tu bodega ya usa Nexor, ingresa con el correo al que te invitaron.
          </p>
          <div className="portada-acciones">
            <a className="portada-boton" data-tamano="grande" href={REGISTRAR}>Registrar mi bodega</a>
            <a className="portada-boton" data-variante="borde-claro" data-tamano="grande" href={INGRESAR}>Ingresar</a>
          </div>
        </section>
      </main>

      <footer className="portada-pie">
        <LogoNexor tamano={28} descriptor={false} />
        <p>Centro de control de bodega para la cadena de frío.</p>
      </footer>
    </div>
  );
}
