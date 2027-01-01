// Generation step of the RAG pipeline: an open-source LLM (Qwen2.5 1.5B Instruct,
// Apache-2.0) running fully in the visitor's browser via WebLLM + WebGPU.
// The model is downloaded once (~1 GB) and cached by the browser.
import type { MLCEngineInterface } from "@mlc-ai/web-llm";
import { keyFacts } from "./knowledge";
import type { Hit } from "./retrieval";

export const LLM_MODEL = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
export const LLM_LABEL = "Qwen2.5 1.5B";
export const LLM_SIZE = "~1 GB";

export type ChatTurn = { role: "user" | "assistant"; content: string };

type GPUNavigator = { gpu?: { requestAdapter(): Promise<unknown | null> } };

export async function hasWebGPU(): Promise<boolean> {
  const gpu = (navigator as unknown as GPUNavigator).gpu;
  if (!gpu) return false;
  try {
    return (await gpu.requestAdapter()) !== null;
  } catch {
    return false;
  }
}

let engine: Promise<MLCEngineInterface> | null = null;
let worker: Worker | null = null;

export function loadLLM(onProgress: (progress: number, text: string) => void): Promise<MLCEngineInterface> {
  engine ??= (async () => {
    const { CreateWebWorkerMLCEngine } = await import("@mlc-ai/web-llm");
    worker = new Worker(new URL("./llm.worker.ts", import.meta.url), { type: "module" });
    return CreateWebWorkerMLCEngine(
      worker,
      LLM_MODEL,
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

const SYSTEM_PROMPT = `You are a helpful assistant on Aditi Chowdhuri's portfolio website. You answer visitors' questions about Aditi by summarizing the CV excerpts you are given. Only use information in the excerpts. Refer to her as "Aditi" or "she". Be concise and specific: 1-3 sentences, or a short bulleted list when listing several items.`;

/** Runs one tiny generation so WebGPU shaders compile before the first real question. */
export async function warmUp(llm: MLCEngineInterface) {
  await llm.chat.completions.create({ messages: [{ role: "user", content: "Hi" }], max_tokens: 1, temperature: 0 });
}

/**
 * The excerpts an answer is grounded in (also shown as source chips). With exact keyword
 * matches available, weak semantic-only matches are dropped: a small model would cite them.
 */
export function groundingHits(hits: Hit[]): Hit[] {
  const exact = hits.some((h) => h.bm25 > 0);
  return hits.filter((h) => !exact || h.bm25 > 0 || h.cosine >= 0.75).slice(0, 4);
}

// Questions about roles, employers, dates or education get the full role list;
// others don't, because the list tempts a small model to attach facts to the wrong job.
const CAREER_Q = /\b(work|worked|job|jobs|role|roles|employ|employer|company|companies|intern|internship|career|experience|study|studied|education|degree|university|college|school|gpa|graduat|when|where)\w*/i;

export async function* generateAnswer(
  llm: MLCEngineInterface,
  question: string,
  hits: Hit[],
  history: ChatTurn[],
  mentions: { term: string; chunk: Hit["chunk"] }[] = []
): AsyncGenerator<string> {
  const excerpts = groundingHits(hits)
    .map((h) => `- (${h.chunk.title}) ${h.chunk.text.length > 650 ? h.chunk.text.slice(0, 650) + "…" : h.chunk.text}`)
    .join("\n");
  const prev = [...history].reverse().find((h) => h.role === "user")?.content;
  const anchors = mentions.map((m) => `"${m.term}" appears in her CV here: (${m.chunk.title}) ${m.chunk.snippet}`).join("\n");
  const prompt =
    `Excerpts from Aditi's CV:\n${excerpts}\n` +
    (CAREER_Q.test(question) ? `${keyFacts()}\n` : "") +
    (anchors ? `${anchors}\n` : "") +
    `\n` +
    (prev ? `(Previous question, for context: ${prev.slice(0, 200)})\n` : "") +
    `Question: ${question}\n\n` +
    `Answer the question from the excerpts, with specifics such as where and when. ` +
    `Only if none of the excerpts is related, say that her CV doesn't cover it.`;
  const stream = await llm.chat.completions.create({
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: prompt }
    ],
    stream: true,
    temperature: 0.1,
    top_p: 0.8,
    max_tokens: 220
  });
  for await (const part of stream) {
    const delta = part.choices[0]?.delta?.content;
    if (delta) yield delta;
  }
}
