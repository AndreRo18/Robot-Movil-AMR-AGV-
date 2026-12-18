import "server-only";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";

// Qué modelo usa el asistente.
//
// 1. IA propia (recomendada): Qwen3 (Apache 2.0) en un servidor propio en la nube
//    con una API compatible con OpenAI: vLLM, Ollama o llama.cpp. Se activa con
//    IA_PROPIA_URL. Así no se paga por pregunta ni se depende de un proveedor.
// 2. Vercel AI Gateway: solo si no hay IA propia configurada (variable
//    ASISTENTE_MODELO, por defecto Claude Haiku).
//
// Variables de la IA propia (ver docs/ia-propia.md):
//   IA_PROPIA_URL     https://mi-servidor/v1  (termina en /v1)
//   IA_PROPIA_MODELO  nombre del modelo en el servidor (por defecto qwen3:4b)
//   IA_PROPIA_CLAVE   clave secreta que el servidor exige (Bearer)
//   IA_PROPIA_TIEMPO  milisegundos máximos por respuesta (por defecto 45000)

export type ModeloAsistente = {
  modelo: LanguageModel;
  /** «propia» = servidor de IA propio; «gateway» = Vercel AI Gateway. */
  proveedor: "propia" | "gateway";
  nombre: string;
  /** Los modelos Qwen3 piensan antes de responder; se apaga para ganar velocidad. */
  qwen3: boolean;
  tiempoMs: number;
};

export function elegirModelo(): ModeloAsistente {
  const url = process.env.IA_PROPIA_URL?.trim();
  if (url) {
    const nombre = process.env.IA_PROPIA_MODELO?.trim() || "qwen3:4b";
    const proveedor = createOpenAICompatible({
      name: "ia-propia",
      baseURL: url.replace(/\/+$/, ""),
      apiKey: process.env.IA_PROPIA_CLAVE?.trim() || undefined,
    });
    return {
      modelo: proveedor.chatModel(nombre),
      proveedor: "propia",
      nombre,
      // «nexor» = Qwen3 con el adaptador LoRA propio
      qwen3: /qwen-?3|nexor/i.test(nombre),
      tiempoMs: Number(process.env.IA_PROPIA_TIEMPO) || 45_000,
    };
  }
  const nombre = process.env.ASISTENTE_MODELO || "anthropic/claude-haiku-5.5";
  return { modelo: nombre, proveedor: "gateway", nombre, qwen3: /qwen-?3/i.test(nombre), tiempoMs: 30_000 };
}

/** Quita el razonamiento interno (<think>…</think>) que algunos modelos dejan en el texto. */
export function limpiarTexto(texto: string) {
  return texto.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/^[\s\S]*?<\/think>/i, "").trim();
}
