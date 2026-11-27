import "server-only";
import { consulta, Filtros } from "../db";
import type { Alerta } from "../tipos";

export async function listar(f: { severidad?: string; tipo?: string } = {}) {
  const w = new Filtros().agregar("severidad = ?", f.severidad).agregar("tipo = ?", f.tipo);
  return consulta<Alerta>(
    `SELECT * FROM v_alertas ${w.where()}
     ORDER BY CASE severidad WHEN 'CRITICA' THEN 0 WHEN 'ADVERTENCIA' THEN 1 ELSE 2 END, tipo, titulo`,
    w.valores,
  );
}
