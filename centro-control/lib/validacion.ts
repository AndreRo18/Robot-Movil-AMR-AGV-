import { z } from "zod";
import { ROLES } from "./permisos";

const texto = (max = 120) => z.string().trim().min(1, "Es obligatorio").max(max);
const textoOpcional = (max = 200) =>
  z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Usa el formato AAAA-MM-DD");

export const CLASES = ["CONGELADO", "REFRIGERADO", "SECO"] as const;
export const UNIDADES = ["CANASTILLA", "CAJA", "UNIDAD", "KG"] as const;
export const TIPOS_MOVIMIENTO = ["ENTRADA", "SALIDA", "TRASLADO", "AJUSTE"] as const;
export const TIPOS_UBICACION = ["RACK", "PISO", "BUFFER", "MUELLE"] as const;
export const ESTADOS_STOCK = ["OK", "BAJO", "AGOTADO", "SOBRESTOCK"] as const;
export const SEVERIDADES = ["CRITICA", "ADVERTENCIA", "INFO"] as const;

export const paginacion = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  por_pagina: z.coerce.number().int().min(1).max(200).default(50),
});

// --- Movimientos -------------------------------------------------------------
// Se identifican productos, lotes y ubicaciones por su CÓDIGO, que es lo que
// leen los equipos (etiquetas, QR, RFID) y lo que entiende un operador.
export const movimientoNuevo = z
  .object({
    tipo: z.enum(TIPOS_MOVIMIENTO),
    sku: texto(40),
    lote: texto(60),
    cantidad: z.coerce.number().int().refine((n) => n !== 0, "No puede ser cero"),
    origen: textoOpcional(40),
    destino: textoOpcional(40),
    estiba: textoOpcional(60),
    motivo: textoOpcional(300),
    referencia: textoOpcional(80),
    dispositivo: textoOpcional(40),
    // Solo para ENTRADA de un lote nuevo (p. ej. desde la línea de empaque)
    fecha_produccion: fecha.optional(),
    fecha_vencimiento: fecha.optional(),
  })
  .superRefine((m, ctx) => {
    const falta = (campo: string, msg: string) => ctx.addIssue({ code: "custom", path: [campo], message: msg });
    if ((m.tipo === "ENTRADA" || m.tipo === "AJUSTE") && !m.destino) falta("destino", "Indica la ubicación");
    if (m.tipo === "SALIDA" && !m.origen) falta("origen", "Indica de dónde sale");
    if (m.tipo === "TRASLADO") {
      if (!m.origen) falta("origen", "Indica el origen");
      if (!m.destino) falta("destino", "Indica el destino");
    }
    if (m.tipo !== "AJUSTE" && m.cantidad < 0) falta("cantidad", "Debe ser positiva");
    if (m.tipo === "AJUSTE" && !m.motivo) falta("motivo", "Todo ajuste necesita un motivo");
  });
export type MovimientoNuevo = z.infer<typeof movimientoNuevo>;

export const filtrosMovimientos = paginacion.extend({
  tipo: z.enum(TIPOS_MOVIMIENTO).optional(),
  sku: z.string().trim().optional(),
  ubicacion: z.string().trim().optional(),
  dispositivo: z.string().trim().optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
});

// --- Catálogo ----------------------------------------------------------------
export const productoNuevo = z
  .object({
    sku: texto(40).transform((s) => s.toUpperCase()),
    nombre: texto(120),
    categoria_id: z.coerce.number().int().positive().optional(),
    clase_temperatura: z.enum(CLASES),
    unidad: z.enum(UNIDADES).default("CANASTILLA"),
    peso_unidad_kg: z.coerce.number().min(0).max(2000).default(0),
    vida_util_dias: z.coerce.number().int().positive().optional(),
    stock_minimo: z.coerce.number().int().min(0).default(0),
    stock_maximo: z.coerce.number().int().min(0).optional(),
  })
  .refine((p) => p.stock_maximo === undefined || p.stock_maximo >= p.stock_minimo, {
    path: ["stock_maximo"],
    message: "Debe ser mayor o igual al mínimo",
  });

export const productoEdicion = z
  .object({
    nombre: texto(120),
    categoria_id: z.coerce.number().int().positive().nullable(),
    peso_unidad_kg: z.coerce.number().min(0).max(2000),
    vida_util_dias: z.coerce.number().int().positive().nullable(),
    stock_minimo: z.coerce.number().int().min(0),
    stock_maximo: z.coerce.number().int().min(0).nullable(),
    activo: z.boolean(),
  })
  .partial()
  .refine((o) => Object.keys(o).length > 0, "No hay cambios");

export const filtrosStock = z.object({
  q: z.string().trim().optional(),
  clase: z.enum(CLASES).optional(),
  estado: z.enum(ESTADOS_STOCK).optional(),
});

export const filtrosExistencias = z.object({
  sku: z.string().trim().optional(),
  zona: z.string().trim().optional(),
  ubicacion: z.string().trim().optional(),
  lote: z.string().trim().optional(),
});

export const loteNuevo = z.object({
  sku: texto(40),
  codigo: texto(60),
  fecha_produccion: fecha,
  fecha_vencimiento: fecha.optional(),
});

// --- Ubicaciones -------------------------------------------------------------
export const ubicacionNueva = z.object({
  zona: texto(10),
  codigo: texto(40).transform((s) => s.toUpperCase()),
  tipo: z.enum(TIPOS_UBICACION).default("RACK"),
  rack: z.coerce.number().int().positive().optional(),
  nivel: z.coerce.number().int().min(1).max(3).optional(),
  posicion: z.coerce.number().int().positive().optional(),
  capacidad_estibas: z.coerce.number().int().positive().default(1),
});

export const ubicacionEdicion = z
  .object({
    capacidad_estibas: z.coerce.number().int().positive(),
    activo: z.boolean(),
  })
  .partial()
  .refine((o) => Object.keys(o).length > 0, "No hay cambios");

// --- Administración ----------------------------------------------------------
export const usuarioEdicion = z
  .object({ rol: z.enum(ROLES), activo: z.boolean() })
  .partial()
  .refine((o) => Object.keys(o).length > 0, "No hay cambios");

export const apiKeyNueva = z.object({
  nombre: texto(80),
  dispositivo: texto(40).transform((s) => s.toUpperCase()),
});

export const sugerenciaDespacho = z.object({
  sku: texto(40),
  cantidad: z.coerce.number().int().positive(),
});
