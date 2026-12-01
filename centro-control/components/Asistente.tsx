"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/cliente";
import type { Celda, Respuesta } from "@/lib/asistente/tipos";
import { Icono } from "./Icono";

type Mensaje =
  | { id: number; de: "persona"; texto: string }
  | { id: number; de: "asistente"; respuesta: Respuesta }
  | { id: number; de: "error"; texto: string };

/**
 * Chat del tablero: la persona pregunta en español y el asistente responde con
 * los datos de la empresa activa (POST /api/v1/asistente). La conversación se
 * conserva mientras la pestaña esté abierta.
 */
export function Asistente({ bienvenida, empresaId }: { bienvenida: Respuesta; empresaId: number }) {
  const clave = `asistente:${empresaId}`;
  const [mensajes, setMensajes] = useState<Mensaje[]>([{ id: 0, de: "asistente", respuesta: bienvenida }]);
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const registro = useRef<HTMLDivElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const cargado = useRef(false);

  // Recupera la conversación de esta pestaña (si la hay)
  useEffect(() => {
    try {
      const guardado = sessionStorage.getItem(clave);
      if (guardado) {
        const previos = JSON.parse(guardado) as Mensaje[];
        if (Array.isArray(previos) && previos.length > 1) setMensajes(previos);
      }
    } catch {
      /* sin almacenamiento: se empieza de cero */
    }
    cargado.current = true;
  }, [clave]);

  useEffect(() => {
    if (cargado.current) {
      try {
        sessionStorage.setItem(clave, JSON.stringify(mensajes.slice(-40)));
      } catch {
        /* ignorar */
      }
    }
    const el = registro.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [mensajes, clave]);

  async function preguntar(pregunta: string) {
    const limpia = pregunta.trim();
    if (!limpia || ocupado) return;
    setTexto("");
    setOcupado(true);
    setMensajes((m) => [...m, { id: Date.now(), de: "persona", texto: limpia }]);
    try {
      const respuesta = await api<Respuesta>("POST", "/api/v1/asistente", { pregunta: limpia });
      setMensajes((m) => [...m, { id: Date.now() + 1, de: "asistente", respuesta }]);
    } catch (e) {
      setMensajes((m) => [...m, { id: Date.now() + 1, de: "error", texto: e instanceof Error ? e.message : "No pude responder" }]);
    } finally {
      setOcupado(false);
      entrada.current?.focus();
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    void preguntar(texto);
  }

  function reiniciar() {
    setMensajes([{ id: Date.now(), de: "asistente", respuesta: bienvenida }]);
    try {
      sessionStorage.removeItem(clave);
    } catch {
      /* ignorar */
    }
    entrada.current?.focus();
  }

  const ultima = [...mensajes].reverse().find((m) => m.de === "asistente") as Extract<Mensaje, { de: "asistente" }> | undefined;
  const sugerencias = ultima?.respuesta.sugerencias ?? [];

  return (
    <section className="asistente" aria-label="Asistente de bodega">
      <header className="asistente-cabeza">
        <span className="asistente-avatar" aria-hidden><Icono nombre="robot" tamano={20} /></span>
        <div>
          <h2>Asistente de bodega</h2>
          <p>Ubicaciones, vencimientos, espacio libre, stock y robots, con los datos de este momento.</p>
        </div>
        {mensajes.length > 1 && (
          <button type="button" className="asistente-limpiar" onClick={reiniciar}>Nueva <span className="ocultar-movil">conversación</span></button>
        )}
      </header>

      <div className="asistente-registro" ref={registro} role="log" aria-live="polite" aria-busy={ocupado}>
        {mensajes.map((m) =>
          m.de === "persona" ? (
            <p key={m.id} className="burbuja" data-de="persona">{m.texto}</p>
          ) : m.de === "error" ? (
            <p key={m.id} className="burbuja" data-de="error">{m.texto}</p>
          ) : (
            <div key={m.id} className="burbuja" data-de="asistente">
              <TextoRico texto={m.respuesta.texto} />
              {m.respuesta.tabla && <TablaRespuesta tabla={m.respuesta.tabla} />}
              {m.respuesta.enlace && (
                <Link className="burbuja-enlace" href={m.respuesta.enlace.href}>{m.respuesta.enlace.texto}</Link>
              )}
            </div>
          ),
        )}
        {ocupado && (
          <p className="burbuja escribiendo" data-de="asistente" aria-label="Buscando la respuesta">
            <i /><i /><i />
          </p>
        )}
      </div>

      {sugerencias.length > 0 && (
        <div className="asistente-sugerencias" aria-label="Preguntas sugeridas">
          {sugerencias.map((s) => (
            <button key={s} type="button" onClick={() => void preguntar(s)} disabled={ocupado}>{s}</button>
          ))}
        </div>
      )}

      <form className="asistente-entrada" onSubmit={enviar}>
        <label htmlFor="pregunta-asistente" className="sr-only">Pregunta</label>
        <input
          id="pregunta-asistente"
          ref={entrada}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={300}
          autoComplete="off"
          placeholder="Escribe tu pregunta, por ejemplo: ¿qué vence esta semana?"
        />
        <button type="submit" className="boton" disabled={ocupado || !texto.trim()}>
          <Icono nombre="enviar" tamano={16} />Preguntar
        </button>
      </form>
    </section>
  );
}

/** Texto con **negrita** y saltos de línea. */
function TextoRico({ texto }: { texto: string }) {
  return (
    <>
      {texto.split("\n").map((linea, i) => (
        <p key={i} className={linea.startsWith("•") ? "burbuja-vineta" : undefined}>{negritas(linea)}</p>
      ))}
    </>
  );
}

function negritas(linea: string): ReactNode[] {
  return linea.split(/(\*\*[^*]+\*\*)/g).map((parte, i) =>
    parte.startsWith("**") && parte.endsWith("**") ? <strong key={i}>{parte.slice(2, -2)}</strong> : <Fragment key={i}>{parte}</Fragment>,
  );
}

function TablaRespuesta({ tabla }: { tabla: NonNullable<Respuesta["tabla"]> }) {
  const num = new Set(tabla.numericas ?? []);
  return (
    <div className="burbuja-tabla">
      <table className="tabla">
        <thead>
          <tr>{tabla.columnas.map((c, i) => <th key={c} className={num.has(i) ? "num" : undefined}>{c}</th>)}</tr>
        </thead>
        <tbody>
          {tabla.filas.map((fila, i) => (
            <tr key={i}>
              {fila.map((celda, j) => <td key={j} className={num.has(j) ? "num" : undefined}><CeldaRespuesta celda={celda} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {tabla.mas ? <p className="burbuja-mas">… y {tabla.mas} más</p> : null}
    </div>
  );
}

function CeldaRespuesta({ celda }: { celda: Celda }) {
  if (typeof celda !== "object") return <>{celda}</>;
  if (celda.href) return <Link href={celda.href} className="codigo">{celda.texto}</Link>;
  if (celda.tono) return <span className="insignia" data-tono={celda.tono}>{celda.texto}</span>;
  return <>{celda.texto}</>;
}
