// Generation step of the RAG pipeline: an open-source LLM (Qwen2.5 Instruct,
// Apache-2.0) running fully in the visitor's browser via WebLLM + WebGPU.
// The model is downloaded once and cached by the browser. Two sizes: the 1.5B model
// by default, and the 0.5B model for GPUs that are short on memory or have crashed.
import type { MLCEngineInterface } from "@mlc-ai/web-llm";
import { keyFacts, type Chunk } from "./knowledge";
import { YES_NO } from "./answer";

export type Tier = "full" | "lite";

export const MODELS: Record<Tier, { id: string; label: string; size: string }> = {
  full: { id: "Qwen2.5-1.5B-Instruct", label: "Qwen2.5 1.5B", size: "~870 MB" },
  lite: { id: "Qwen2.5-0.5B-Instruct", label: "Qwen2.5 0.5B", size: "~280 MB" }
};

// Set after a GPU crash so later visits start with the lighter model.
const TIER_KEY = "ask-aditi.ai-tier";

export type ChatTurn = { role: "user" | "assistant"; content: string };

type GPUAdapterLike = { features: { has(f: string): boolean }; info?: { isFallbackAdapter?: boolean } };
type GPUNavigator = {
  gpu?: { requestAdapter(o?: { powerPreference?: string }): Promise<GPUAdapterLike | null> };
  deviceMemory?: number;
};

export type GpuProbe = { ok: false } | { ok: true; f16: boolean; tier: Tier };

/**
 * Checks WebGPU support and picks a model size: the lighter model on phones, low-RAM
 * machines (integrated GPUs share system memory), or after an earlier crash.
 */
export async function probeGPU(): Promise<GpuProbe> {
  const nav = navigator as unknown as GPUNavigator;
  if (!nav.gpu) return { ok: false };
  try {
    const adapter = await nav.gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter || adapter.info?.isFallbackAdapter) return { ok: false };
    const lowMemory = (nav.deviceMemory ?? 8) <= 4 || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    const tier: Tier = localStorage.getItem(TIER_KEY) === "lite" || lowMemory ? "lite" : "full";
    return { ok: true, f16: adapter.features.has("shader-f16"), tier };
  } catch {
    return { ok: false };
  }
}

/** Remembers that this device needs the lighter model. */
export function preferLite() {
  localStorage.setItem(TIER_KEY, "lite");
}

/** A failed download (network, disk quota) rather than the GPU giving up. */
export function isDownloadError(err: unknown): boolean {
  return /fetch|network|quota|cache|storage|404|403/i.test(String((err as Error)?.message ?? err));
}

let engine: Promise<MLCEngineInterface> | null = null;
let worker: Worker | null = null;

export function loadLLM(
  tier: Tier,
  f16: boolean,
  onProgress: (progress: number, text: string) => void
): Promise<MLCEngineInterface> {
  engine ??= (async () => {
    const { CreateWebWorkerMLCEngine } = await import("@mlc-ai/web-llm");
    worker = new Worker(new URL("./llm.worker.ts", import.meta.url), { type: "module" });
    // GPUs without 16-bit float shaders need the f32 build of the same model.
    const id = `${MODELS[tier].id}-${f16 ? "q4f16_1" : "q4f32_1"}-MLC`;
    return CreateWebWorkerMLCEngine(
      worker,
      id,
      { initProgressCallback: (r) => onProgress(r.progress, r.text) },
      // A 2K context is plenty for CV Q&A and keeps GPU memory low on laptops.
      { context_window_size: 2048 }
    );
  })();
  engine.catch(() => resetLLM()); // allow a retry after a failed download
  return engine;
}

/** Drops the engine (e.g. after the GPU device was lost) so the next load starts clean. */
export function resetLLM() {
  worker?.terminate();
  worker = null;
  engine = null;
}

const SYSTEM_PROMPT = `You are a helpful assistant on Aditi Chowdhuri's portfolio website. You answer visitors' questions about Aditi by summarizing the numbered CV excerpts you are given. Only use information in the excerpts: never add employers, tools, dates or numbers that are not in them. Refer to her as "Aditi" or "she". Do not write citation numbers; they are added automatically.`;

/** Runs one tiny generation so WebGPU shaders compile before the first real question. */
export async function warmUp(llm: MLCEngineInterface) {
  await llm.chat.completions.create({ messages: [{ role: "user", content: "Hi" }], max_tokens: 1, temperature: 0 });
}

// Questions about roles, employers, dates or education get the full role list;
// others don't, because the list tempts a small model to attach facts to the wrong job.
export const CAREER_Q = /\b(work|worked|job|jobs|role|roles|employ|employer|company|companies|intern|internship|career|experience|study|studied|education|degree|university|college|school|gpa|graduat|when|where)\w*/i;

export type AnswerLength = "short" | "long";

export type GenStats = { prompt: number; completion: number; decodePerSec?: number; firstTokenS?: number };

const INSTRUCTIONS: Record<AnswerLength, { ask: string; maxTokens: number }> = {
  short: {
    ask: "Answer in one or two sentences. Include one concrete specific (where, when, or a number) from the excerpts.",
    maxTokens: 90
  },
  long: {
    ask:
      "Give a detailed answer: one summary sentence, then 3 to 6 bullet points starting with \"- \". " +
      "Each bullet states one fact from the excerpts with specifics: what she built, where, when and measurable results.",
    maxTokens: 380
  }
};

/**
 * Streams an answer grounded in `sources`, numbered [1]..[n] in the prompt so the
 * post-hoc citations (answer.ts attribute) line up with what the model saw.
 */
export async function* generateAnswer(
  llm: MLCEngineInterface,
  question: string,
  sources: Chunk[],
  opts: {
    length: AnswerLength;
    prev?: string;
    mentions?: { term: string; chunk: Chunk }[];
    onStats?: (s: GenStats) => void;
  }
): AsyncGenerator<string> {
  const excerpts = sources
    .map((c, i) => `[${i + 1}] (${c.title}) ${c.text.length > 650 ? c.text.slice(0, 650) + "…" : c.text}`)
    .join("\n");
  const anchors = (opts.mentions ?? [])
    .map((m) => `"${m.term}" appears in her CV here: (${m.chunk.title}) ${m.chunk.snippet}`)
    .join("\n");
  const { maxTokens } = INSTRUCTIONS[opts.length];
  // Only yes/no questions get the yes/no instruction: small models otherwise open every answer with "Yes".
  const ask = (YES_NO.test(question.trim()) ? "Start with Yes or No. " : "") + INSTRUCTIONS[opts.length].ask;
  const prompt =
    `Excerpts from Aditi's CV:\n${excerpts}\n` +
    (CAREER_Q.test(question) ? `${keyFacts()}\n` : "") +
    (anchors ? `${anchors}\n` : "") +
    `\n` +
    (opts.prev ? `(Previous question, for context: ${opts.prev.slice(0, 200)})\n` : "") +
    `Question: ${question}\n\n` +
    `${ask} Only if none of the excerpts is related, say that her CV doesn't cover it.`;
  const stream = await llm.chat.completions.create({
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: prompt }
    ],
    stream: true,
    stream_options: { include_usage: true },
    temperature: 0.1,
    top_p: 0.8,
    max_tokens: maxTokens
  });
  for await (const part of stream) {
    const delta = part.choices[0]?.delta?.content;
    if (delta) yield delta;
    if (part.usage) {
      opts.onStats?.({
        prompt: part.usage.prompt_tokens,
        completion: part.usage.completion_tokens,
        decodePerSec: part.usage.extra?.decode_tokens_per_s,
        firstTokenS: part.usage.extra?.time_to_first_token_s
      });
    }
  }
}
