"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, datosFormulario, ErrorCliente } from "@/lib/cliente";
import { Icono } from "./Icono";

const ROLES: Array<[string, string, string]> = [
  ["admin", "Administrador", "Todo en la empresa, incluidas invitaciones"],
  ["supervisor", "Supervisor", "Catálogo, ubicaciones y ajustes"],
  ["operador", "Operador", "Registra entradas, traslados y salidas"],
  ["consulta", "Consulta", "Solo lectura"],
];

function mensajeDe(e: unknown) {
  return e instanceof ErrorCliente ? e.message : "No se pudo conectar con el servidor";
}

/** Texto del correo de invitación (se abre en el programa de correo de quien invita). */
export function enlaceCorreo(d: { email: string; empresa: string; rol: string; enlace: string; invita: string }) {
  const rol = ROLES.find((r) => r[0] === d.rol)?.[1] ?? d.rol;
  const asunto = `Invitación al Centro de Control · ${d.empresa}`;
  const cuerpo = [
    "Hola,",
    "",
    `${d.invita} te invitó a ${d.empresa} en el Centro de Control de bodega, con el rol de ${rol}.`,
    "",
    `1. Abre este enlace: ${d.enlace}`,
    `2. Ingresa o crea tu cuenta usando exactamente este correo: ${d.email}`,
    "3. Si te llega un correo de verificación, confírmalo y vuelve a entrar.",
    "",
    "La invitación vence en 14 días.",
  ].join("\n");
  return `mailto:${encodeURIComponent(d.email)}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
}

function BotonCopiar({ texto, etiqueta = "Copiar enlace" }: { texto: string; etiqueta?: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      type="button"
      className="boton"
      data-variante="secundario"
      onClick={async () => {
        try { await navigator.clipboard.writeText(texto); setCopiado(true); setTimeout(() => setCopiado(false), 1800); } catch { /* sin permiso de portapapeles */ }
      }}
    >
      <Icono nombre={copiado ? "check" : "copiar"} /> {copiado ? "Copiado" : etiqueta}
    </button>
  );
}

// --- Equipo ---------------------------------------------------------------------
export function EditorMiembro({ id, rol, activo, esYo }: { id: number; rol: string; activo: boolean; esYo: boolean }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string>();

  async function guardar(cambios: { rol?: string; activo?: boolean }) {
    setOcupado(true);
    setError(undefined);
    try {
      await api("PATCH", `/api/v1/miembros/${id}`, cambios);
      router.refresh();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="fila">
      <select aria-label="Rol" defaultValue={rol} disabled={ocupado || esYo || !activo} onChange={(e) => guardar({ rol: e.target.value })}>
        {ROLES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
      {!esYo && (
        <button className="boton" data-variante={activo ? "peligro" : "secundario"} disabled={ocupado} onClick={() => guardar({ activo: !activo })}>
          {activo ? "Retirar de la bodega" : "Reincorporar"}
        </button>
      )}
      {esYo && <span className="chico secundario">Tu cuenta</span>}
      {error && <span className="campo-error">{error}</span>}
    </div>
  );
}

type Envio = { enviado: true } | { enviado: false; motivo: string };

export function FormInvitacion({ empresa, invita }: { empresa: string; invita: string }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string>();
  const [creada, setCreada] = useState<{ email: string; rol: string; enlace: string; correo: Envio }>();

  return (
    <div className="pila" style={{ gap: 12 }}>
      <form
        className="formulario"
        onSubmit={async (ev) => {
          ev.preventDefault();
          const form = ev.currentTarget;
          setOcupado(true);
          setError(undefined);
          try {
            const r = await api<{ email: string; rol: string; enlace: string; correo: Envio }>("POST", "/api/v1/invitaciones", datosFormulario(form));
            setCreada(r);
            form.reset();
            router.refresh();
          } catch (e) {
            setError(mensajeDe(e));
          } finally {
            setOcupado(false);
          }
        }}
      >
        <label className="campo" style={{ gridColumn: "span 2" }}>
          <span>Correo de la persona</span>
          <input name="email" type="email" required placeholder="nombre@empresa.com" autoComplete="off" />
        </label>
        <label className="campo">
          <span>Rol</span>
          <select name="rol" defaultValue="operador">
            {ROLES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </label>
        <div className="formulario-acciones">
          <button className="boton" type="submit" disabled={ocupado}><Icono nombre="correo" /> {ocupado ? "Enviando…" : "Enviar invitación"}</button>
          <span className="campo-ayuda">Le llega un correo con el enlace. Al entrar con ese mismo correo (verificado) queda agregada sola.</span>
          {error && <span className="campo-error">{error}</span>}
        </div>
      </form>
      {creada && (creada.correo.enviado ? (
        <div className="aviso" data-tono="correcto" role="status">
          <div style={{ marginBottom: 8 }}>
            Correo de invitación enviado a <strong>{creada.email}</strong>. Si no lo ve, que revise <em>Spam</em> o <em>Promociones</em>; también puedes compartir el enlace:
          </div>
          <BotonCopiar texto={creada.enlace} />
        </div>
      ) : (
        <div className="aviso" data-tono="advertencia" role="status">
          <div style={{ marginBottom: 8 }}>
            La invitación para <strong>{creada.email}</strong> quedó creada, pero el correo no se envió: {creada.correo.motivo}.
            Comparte el enlace por otro medio (WhatsApp, chat o tu correo):
          </div>
          <div className="fila">
            <BotonCopiar texto={creada.enlace} />
            <a className="boton" data-variante="secundario" href={enlaceCorreo({ ...creada, empresa, invita })}><Icono nombre="correo" /> Abrir mi programa de correo</a>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AccionesInvitacion({ id, email, rol, enlace, empresa, invita, correoActivo }: { id: number; email: string; rol: string; enlace: string; empresa: string; invita: string; correoActivo: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [estado, setEstado] = useState<"listo" | "enviando" | "enviado">("listo");
  return (
    <span className="fila">
      {correoActivo ? (
        <button
          className="boton"
          data-variante="secundario"
          disabled={estado === "enviando"}
          onClick={async () => {
            setEstado("enviando");
            setError(undefined);
            try {
              const r = await api<{ correo: Envio }>("POST", `/api/v1/invitaciones/${id}/reenviar`);
              if (r.correo.enviado) setEstado("enviado");
              else { setEstado("listo"); setError(r.correo.motivo); }
            } catch (e) {
              setEstado("listo");
              setError(mensajeDe(e));
            }
          }}
        >
          <Icono nombre={estado === "enviado" ? "check" : "correo"} /> {estado === "enviando" ? "Enviando…" : estado === "enviado" ? "Reenviado" : "Reenviar"}
        </button>
      ) : (
        <a className="boton" data-variante="secundario" href={enlaceCorreo({ email, rol, enlace, empresa, invita })} title="Abrir correo"><Icono nombre="correo" /> Reenviar</a>
      )}
      <BotonCopiar texto={enlace} etiqueta="Enlace" />
      <button
        className="boton"
        data-variante="peligro"
        onClick={async () => {
          try { await api("DELETE", `/api/v1/invitaciones/${id}`); router.refresh(); } catch (e) { setError(mensajeDe(e)); }
        }}
      >
        Revocar
      </button>
      {error && <span className="campo-error">{error}</span>}
    </span>
  );
}

// --- Robots y claves ---------------------------------------------------------------
export function FormEquipo() {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string>();
  const [nueva, setNueva] = useState<{ dispositivo: string; clave: string }>();

  return (
    <div className="pila" style={{ gap: 12 }}>
      <form
        className="formulario"
        onSubmit={async (ev) => {
          ev.preventDefault();
          const form = ev.currentTarget;
          setOcupado(true);
          setError(undefined);
          try {
            const r = await api<{ dispositivo: string; clave: string }>("POST", "/api/v1/api-keys", datosFormulario(form));
            setNueva(r);
            form.reset();
            router.refresh();
          } catch (e) {
            setError(mensajeDe(e));
          } finally {
            setOcupado(false);
          }
        }}
      >
        <label className="campo">
          <span>Código del equipo</span>
          <input name="dispositivo" required placeholder="AGV-CG-01" />
          <span className="campo-ayuda">Aparece en el historial</span>
        </label>
        <label className="campo" style={{ gridColumn: "span 2" }}>
          <span>Descripción</span>
          <input name="nombre" required placeholder="AGV de almacenamiento, zona de congelados" />
        </label>
        <div className="formulario-acciones">
          <button className="boton" type="submit" disabled={ocupado}><Icono nombre="claves" /> {ocupado ? "Creando…" : "Crear clave"}</button>
          {error && <span className="campo-error">{error}</span>}
        </div>
      </form>
      {nueva && (
        <div className="aviso" data-tono="advertencia" role="status">
          Clave de <strong>{nueva.dispositivo}</strong>. Cópiala ahora y guárdala en el equipo: no se volverá a mostrar.
          <code className="clave-generada">{nueva.clave}</code>
          <div style={{ marginTop: 8 }}><BotonCopiar texto={nueva.clave} etiqueta="Copiar clave" /></div>
        </div>
      )}
    </div>
  );
}

export function RevocarClave({ id, dispositivo }: { id: number; dispositivo: string }) {
  const router = useRouter();
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState<string>();

  if (!confirmar) {
    return <button className="boton" data-variante="peligro" onClick={() => setConfirmar(true)}>Revocar</button>;
  }
  return (
    <span className="fila">
      <span className="chico">¿{dispositivo} dejará de operar?</span>
      <button
        className="boton"
        data-variante="critico"
        onClick={async () => {
          try { await api("DELETE", `/api/v1/api-keys/${id}`); router.refresh(); } catch (e) { setError(mensajeDe(e)); }
        }}
      >
        Sí, revocar
      </button>
      <button className="boton" data-variante="secundario" onClick={() => setConfirmar(false)}>Cancelar</button>
      {error && <span className="campo-error">{error}</span>}
    </span>
  );
}

// --- Ajustes de vencimiento ------------------------------------------------------------
export function FormAjustes({ inicial }: { inicial: { alerta: number; fefo: number; caducado: number } }) {
  const router = useRouter();
  const [v, setV] = useState(inicial);
  const [aviso, setAviso] = useState<{ tono: string; texto: string }>();
  const [ocupado, setOcupado] = useState(false);
  const campo = (k: keyof typeof v, titulo: string, ayuda: string) => (
    <label className="campo">
      <span>{titulo}</span>
      <input type="number" min={0} value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} />
      <span className="campo-ayuda">{ayuda}</span>
    </label>
  );
  return (
    <form
      className="formulario"
      onSubmit={async (ev) => {
        ev.preventDefault();
        setOcupado(true);
        setAviso(undefined);
        try {
          await api("PUT", "/api/v1/configuracion", { dias_alerta_vencimiento: v.alerta, dias_fefo: v.fefo, dias_caducado: v.caducado });
          setAviso({ tono: "correcto", texto: "Ajustes guardados. Las alertas y el orden de despacho ya usan los nuevos valores." });
          router.refresh();
        } catch (e) {
          setAviso({ tono: "critico", texto: mensajeDe(e) });
        } finally {
          setOcupado(false);
        }
      }}
    >
      {campo("alerta", "Aviso de vencimiento (días)", "Alerta informativa; 90 = 3 meses")}
      {campo("fefo", "FEFO (días)", "Desde aquí el lote se despacha primero")}
      {campo("caducado", "Caducado (días)", "Desde aquí va al puesto de caducados")}
      <div className="formulario-acciones">
        <button className="boton" type="submit" disabled={ocupado}><Icono nombre="check" /> {ocupado ? "Guardando…" : "Guardar ajustes"}</button>
        <button type="button" className="boton" data-variante="secundario" onClick={() => setV({ alerta: 90, fefo: 30, caducado: 7 })}>Volver a 90 / 30 / 7</button>
      </div>
      {aviso && <div className="aviso ancho" data-tono={aviso.tono} role="status">{aviso.texto}</div>}
    </form>
  );
}

// --- Empresas (plataforma) ------------------------------------------------------------------
export function FormEmpresa({ invita }: { invita: string }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string>();
  const [creada, setCreada] = useState<{ nombre: string; email?: string; enlace: string | null; correo: Envio | null }>();

  return (
    <div className="pila" style={{ gap: 12 }}>
      <form
        className="formulario"
        onSubmit={async (ev) => {
          ev.preventDefault();
          const form = ev.currentTarget;
          const d = datosFormulario(form);
          setOcupado(true);
          setError(undefined);
          try {
            const r = await api<{ enlace_invitacion: string | null; correo: Envio | null }>("POST", "/api/v1/empresas", {
              ...d, bodega_estandar: (form.elements.namedItem("bodega_estandar") as HTMLInputElement).checked,
            });
            setCreada({ nombre: d.nombre, email: d.email_admin, enlace: r.enlace_invitacion, correo: r.correo });
            form.reset();
            router.refresh();
          } catch (e) {
            setError(mensajeDe(e));
          } finally {
            setOcupado(false);
          }
        }}
      >
        <label className="campo" style={{ gridColumn: "span 2" }}><span>Nombre de la bodega</span><input name="nombre" required placeholder="Frigorífico del Norte S.A.S." /></label>
        <label className="campo"><span>NIT</span><input name="nit" placeholder="900.000.000-0" /></label>
        <label className="campo"><span>Sector</span><input name="sector" placeholder="Avícola, lácteos, cárnicos…" /></label>
        <label className="campo" style={{ gridColumn: "span 2" }}>
          <span>Correo del gerente o administrador de la bodega</span>
          <input name="email_admin" type="email" placeholder="gerente@empresa.com" />
          <span className="campo-ayuda">Recibe una invitación con rol de administrador</span>
        </label>
        <label className="campo" style={{ alignSelf: "center" }}>
          <span className="fila"><input type="checkbox" name="bodega_estandar" defaultChecked /> Crear bodega estándar</span>
          <span className="campo-ayuda">Recepción, congelados, refrigerados, secos, caducados y 4 muelles</span>
        </label>
        <div className="formulario-acciones">
          <button className="boton" type="submit" disabled={ocupado}><Icono nombre="empresas" /> {ocupado ? "Creando…" : "Crear bodega"}</button>
          {error && <span className="campo-error">{error}</span>}
        </div>
      </form>
      {creada && (
        <div className="aviso" data-tono="correcto" role="status">
          <div style={{ marginBottom: creada.enlace ? 8 : 0 }}>
            Bodega <strong>{creada.nombre}</strong> creada.
            {creada.correo?.enviado && <> Invitación enviada por correo a <strong>{creada.email}</strong>.</>}
            {creada.correo && !creada.correo.enviado && <> La invitación no se pudo enviar por correo ({creada.correo.motivo}); comparte el enlace.</>}
          </div>
          {creada.enlace && creada.email && !creada.correo?.enviado && (
            <div className="fila">
              <a className="boton" href={enlaceCorreo({ email: creada.email, empresa: creada.nombre, rol: "admin", enlace: creada.enlace, invita })}>
                <Icono nombre="correo" /> Enviar invitación al administrador
              </a>
              <BotonCopiar texto={creada.enlace} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function EstadoEmpresa({ id, activa }: { id: number; activa: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  return (
    <span className="fila">
      <button
        className="boton"
        data-variante={activa ? "peligro" : "secundario"}
        onClick={async () => {
          try { await api("PATCH", `/api/v1/empresas/${id}`, { activa: !activa }); router.refresh(); } catch (e) { setError(mensajeDe(e)); }
        }}
      >
        {activa ? "Suspender" : "Reactivar"}
      </button>
      {error && <span className="campo-error">{error}</span>}
    </span>
  );
}

// --- Estado del envío de correos -------------------------------------------------------------
export function PruebaCorreo({ activo, remitente }: { activo: boolean; remitente: string | null }) {
  const [estado, setEstado] = useState<"listo" | "enviando">("listo");
  const [aviso, setAviso] = useState<{ tono: string; texto: string }>();
  return (
    <div className="pila" style={{ gap: 12 }}>
      <div className="fila">
        {activo
          ? <span className="insignia" data-tono="correcto">Activo · se envía desde {remitente}</span>
          : <span className="insignia" data-tono="advertencia">No configurado · las invitaciones se comparten con el enlace</span>}
        {activo && (
          <button
            className="boton"
            data-variante="secundario"
            disabled={estado === "enviando"}
            onClick={async () => {
              setEstado("enviando");
              setAviso(undefined);
              try {
                const r = await api<{ para: string; correo: Envio }>("POST", "/api/v1/correo/prueba");
                setAviso(r.correo.enviado
                  ? { tono: "correcto", texto: `Correo de prueba enviado a ${r.para}. Revisa tu bandeja (y Spam).` }
                  : { tono: "critico", texto: r.correo.motivo });
              } catch (e) {
                setAviso({ tono: "critico", texto: mensajeDe(e) });
              } finally {
                setEstado("listo");
              }
            }}
          >
            <Icono nombre="correo" /> {estado === "enviando" ? "Enviando…" : "Enviarme un correo de prueba"}
          </button>
        )}
      </div>
      {aviso && <div className="aviso" data-tono={aviso.tono} role="status">{aviso.texto}</div>}
    </div>
  );
}
