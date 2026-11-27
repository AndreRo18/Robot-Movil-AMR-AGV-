import * as movs from "@/app/api/v1/movimientos/route";
import * as stock from "@/app/api/v1/stock/route";
import * as alertas from "@/app/api/v1/alertas/route";
import * as resumen from "@/app/api/v1/resumen/route";
import * as yo from "@/app/api/v1/yo/route";
import * as keys from "@/app/api/v1/api-keys/route";
import * as key from "@/app/api/v1/api-keys/[id]/route";
import * as usuarios from "@/app/api/v1/usuarios/[id]/route";
import * as productos from "@/app/api/v1/productos/route";
import * as producto from "@/app/api/v1/productos/[id]/route";
import * as sugerencia from "@/app/api/v1/despacho/sugerencia/route";
import * as mapa from "@/app/api/v1/zonas/[codigo]/mapa/route";
import * as ubic from "@/app/api/v1/ubicaciones/route";
import * as salud from "@/app/api/v1/salud/route";

const B = "http://x/api/v1";
let fallos = 0;
async function llamar(h: any, metodo: string, url: string, opts: { cuerpo?: any; clave?: string; params?: any } = {}) {
  const req = new Request(B + url, {
    method: metodo,
    headers: { ...(opts.cuerpo ? { "content-type": "application/json" } : {}), ...(opts.clave ? { authorization: `Bearer ${opts.clave}` } : {}) },
    body: opts.cuerpo ? JSON.stringify(opts.cuerpo) : undefined,
  });
  const res: Response = await h(req, { params: Promise.resolve(opts.params ?? {}) });
  return { estado: res.status, json: await res.json() };
}
function espera(nombre: string, cond: boolean, extra?: any) {
  console.log(`${cond ? "ok  " : "FALLO"} ${nombre}${cond ? "" : " → " + JSON.stringify(extra)}`);
  if (!cond) fallos++;
}
const sesion = (sub: string, email: string, name: string) => ((globalThis as any).__sesion = { user: { sub, email, name } });
const sinSesion = () => ((globalThis as any).__sesion = null);

process.env.ADMIN_EMAILS = "jefe@bodega.co";

// Salud
let r = await llamar(salud.GET, "GET", "/salud");
espera("salud responde ok", r.estado === 200 && r.json.estado === "ok", r);

// Sin autenticación
sinSesion();
r = await llamar(stock.GET, "GET", "/stock");
espera("sin sesión → 401", r.estado === 401 && r.json.error.codigo === "NO_AUTENTICADO", r);

// Primer ingreso: admin por ADMIN_EMAILS, otro usuario queda en consulta
sesion("auth0|jefe", "jefe@bodega.co", "Jefe de Bodega");
r = await llamar(yo.GET, "GET", "/yo");
espera("admin bootstrap por correo", r.json.data?.rol === "admin", r);
const adminId = r.json.data.id;

sesion("auth0|ana", "ana@bodega.co", "Ana Operaria");
r = await llamar(yo.GET, "GET", "/yo");
espera("usuario nuevo queda en consulta", r.json.data?.rol === "consulta" && r.json.data.permisos.length === 1, r);
const anaId = r.json.data.id;

r = await llamar(stock.GET, "GET", "/stock?estado=BAJO");
espera("consulta lee stock filtrado", r.estado === 200 && r.json.data.length === 2 && r.json.data.every((s: any) => s.estado === "BAJO"), r.json);
r = await llamar(stock.GET, "GET", "/stock?q=pollo");
espera("búsqueda por texto", r.estado === 200 && r.json.data.length >= 2, r.json.data?.map((s: any) => s.sku));

r = await llamar(movs.POST, "POST", "/movimientos", { cuerpo: { tipo: "ENTRADA", sku: "CG-ALA", lote: "X", destino: "CG-R04-N3-P05", cantidad: 1 } });
espera("consulta no puede registrar → 403", r.estado === 403, r);

// Admin sube a Ana a operador
sesion("auth0|jefe", "jefe@bodega.co", "Jefe de Bodega");
r = await llamar(usuarios.PATCH, "PATCH", `/usuarios/${anaId}`, { cuerpo: { rol: "operador" }, params: { id: String(anaId) } });
espera("admin cambia rol", r.estado === 200 && r.json.data.rol === "operador", r);
r = await llamar(usuarios.PATCH, "PATCH", `/usuarios/${adminId}`, { cuerpo: { rol: "consulta" }, params: { id: String(adminId) } });
espera("admin no puede degradarse", r.estado === 409 && r.json.error.codigo === "AUTO_DEGRADACION", r);

// Clave para el AMR
r = await llamar(keys.POST, "POST", "/api-keys", { cuerpo: { nombre: "AMR de procesos", dispositivo: "amr-01" } });
espera("crear API key devuelve clave una vez", r.estado === 201 && r.json.data.clave.startsWith("ccb_") && r.json.data.dispositivo === "AMR-01", r);
const clave = r.json.data.clave;
const claveId = r.json.data.id;

// El robot registra: entrada de lote nuevo desde la línea de empaque
sinSesion();
r = await llamar(yo.GET, "GET", "/yo", { clave });
espera("equipo se identifica con su clave", r.json.data?.tipo === "ROBOT" && r.json.data.rol === "equipo", r);

r = await llamar(movs.POST, "POST", "/movimientos", { clave, cuerpo: {
  tipo: "ENTRADA", sku: "CG-MUS", lote: "L261127-A", fecha_produccion: "2026-11-27",
  destino: "REC-B01", cantidad: 40, estiba: "EST-90001", referencia: "OP-261127" } });
espera("robot: entrada con lote nuevo → 201", r.estado === 201 && r.json.data.dispositivo === "AMR-01" && r.json.data.actor_tipo === "ROBOT", r);

r = await llamar(movs.POST, "POST", "/movimientos", { clave, cuerpo: {
  tipo: "TRASLADO", sku: "CG-MUS", lote: "L261127-A", origen: "REC-B01", destino: "CG-R04-N3-P05", cantidad: 40, estiba: "EST-90001" } });
espera("robot: traslado a rack de congelados", r.estado === 201 && r.json.data.destino === "CG-R04-N3-P05", r);

r = await llamar(movs.POST, "POST", "/movimientos", { clave, cuerpo: {
  tipo: "TRASLADO", sku: "CG-MUS", lote: "L261127-A", origen: "CG-R04-N3-P05", destino: "RF-R04-N3-P05", cantidad: 40, estiba: "EST-90001" } });
espera("cadena de frío: congelado a refrigerados → 422", r.estado === 422 && r.json.error.codigo === "ZONA_INCOMPATIBLE", r);

r = await llamar(movs.POST, "POST", "/movimientos", { clave, cuerpo: {
  tipo: "SALIDA", sku: "CG-MUS", lote: "L261127-A", origen: "CG-R04-N3-P05", cantidad: 999, estiba: "EST-90001" } });
espera("stock insuficiente → 409", r.estado === 409 && r.json.error.codigo === "STOCK_INSUFICIENTE", r);

r = await llamar(movs.POST, "POST", "/movimientos", { clave, cuerpo: {
  tipo: "AJUSTE", sku: "CG-MUS", lote: "L261127-A", destino: "CG-R04-N3-P05", cantidad: -1, motivo: "x" } });
espera("equipo no puede ajustar → 403", r.estado === 403, r);

r = await llamar(movs.POST, "POST", "/movimientos", { clave, cuerpo: { tipo: "TRASLADO", sku: "CG-MUS", lote: "L1", cantidad: 5 } });
espera("validación explica campos faltantes → 422", r.estado === 422 && r.json.error.detalles.some((d: any) => d.campo === "origen"), r);

r = await llamar(movs.POST, "POST", "/movimientos", { clave, cuerpo: { tipo: "SALIDA", sku: "NOPE", lote: "L1", origen: "DSP-M1", cantidad: 5 } });
espera("producto inexistente → 404", r.estado === 404, r);

// El alta de CG-MUS lo sacó de BAJO (54 + 40 = 94 ≥ 80)
r = await llamar(alertas.GET, "GET", "/alertas", { clave });
espera("alerta de CG-MUS desaparece sola", r.estado === 200 && !r.json.data.some((a: any) => a.sku === "CG-MUS" && a.tipo === "STOCK_BAJO"), r.json.data?.map((a: any) => a.sku + a.tipo));

r = await llamar(sugerencia.GET, "GET", "/despacho/sugerencia?sku=cg-ala&cantidad=50", { clave });
espera("sugerencia FIFO/FEFO cubre 50", r.estado === 200 && r.json.data.cubierto === 50 && r.json.data.plan[0].orden_despacho === 1, r.json.data);

r = await llamar(ubic.GET, "GET", "/ubicaciones?zona=CG&libres=true", { clave });
espera("ubicaciones libres para el AGV", r.estado === 200 && r.json.data.length === 47 && r.json.data.every((u: any) => u.estibas === 0), r.json.data?.length);

r = await llamar(mapa.GET, "GET", "/zonas/rf/mapa", { clave, params: { codigo: "rf" } });
espera("mapa de racks RF (60 celdas)", r.estado === 200 && r.json.data.length === 60, r.json.data?.length);

r = await llamar(movs.GET, "GET", "/movimientos?dispositivo=amr-01&por_pagina=1", { clave });
espera("historial filtrado y paginado", r.estado === 200 && r.json.meta.total === 3 && r.json.data.length === 1 && r.json.meta.paginas === 3, r.json.meta);

r = await llamar(resumen.GET, "GET", "/resumen", { clave });
espera("resumen del tablero", r.estado === 200 && r.json.data.indicadores.movimientos_hoy >= 3 && r.json.data.zonas.length === 5, r.json.data?.indicadores);

// Catálogo: operador no puede, admin sí
sesion("auth0|ana", "ana@bodega.co", "Ana Operaria");
r = await llamar(productos.POST, "POST", "/productos", { cuerpo: { sku: "cg-pec", nombre: "Pechuga congelada", clase_temperatura: "CONGELADO" } });
espera("operador no gestiona catálogo → 403", r.estado === 403, r);
sesion("auth0|jefe", "jefe@bodega.co", "Jefe de Bodega");
r = await llamar(productos.POST, "POST", "/productos", { cuerpo: { sku: "cg-pec", nombre: "Pechuga congelada", clase_temperatura: "CONGELADO", stock_minimo: 10, stock_maximo: 5 } });
espera("máximo < mínimo → 422", r.estado === 422, r);
r = await llamar(productos.POST, "POST", "/productos", { cuerpo: { sku: "cg-pec", nombre: "Pechuga congelada", clase_temperatura: "CONGELADO", stock_minimo: 50, vida_util_dias: 365 } });
espera("crear producto", r.estado === 201 && r.json.data.sku === "CG-PEC", r);
const pid = r.json.data.id;
r = await llamar(productos.POST, "POST", "/productos", { cuerpo: { sku: "CG-PEC", nombre: "Otro", clase_temperatura: "SECO" } });
espera("SKU duplicado → 409", r.estado === 409 && r.json.error.codigo === "DUPLICADO", r);
r = await llamar(producto.PATCH, "PATCH", `/productos/${pid}`, { cuerpo: { stock_minimo: 20 }, params: { id: String(pid) } });
espera("editar mínimo", r.estado === 200 && r.json.data.stock_minimo === 20, r);

// Ajuste de supervisor/admin con motivo
r = await llamar(movs.POST, "POST", "/movimientos", { cuerpo: {
  tipo: "AJUSTE", sku: "CG-MUS", lote: "L261127-A", destino: "CG-R04-N3-P05", cantidad: -2, estiba: "EST-90001", motivo: "Conteo cíclico" } });
espera("admin registra ajuste", r.estado === 201 && r.json.data.actor === "Jefe de Bodega", r);

// Revocar clave
r = await llamar(key.DELETE, "DELETE", `/api-keys/${claveId}`, { params: { id: String(claveId) } });
espera("revocar clave", r.estado === 200, r);
sinSesion();
r = await llamar(stock.GET, "GET", "/stock", { clave });
espera("clave revocada → 401", r.estado === 401, r);

console.log(fallos ? `\n${fallos} FALLOS` : "\nTodo correcto");
process.exit(fallos ? 1 : 0);
