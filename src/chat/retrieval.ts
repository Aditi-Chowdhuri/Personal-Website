// Hybrid retrieval over the CV knowledge base:
//  - BM25 keyword search (instant, exact terms like "Kubernetes" or "C#")
//  - dense embeddings from bge-small-en-v1.5 (semantic, e.g. "graph database" -> Neptune)
// merged with reciprocal rank fusion. Keyword search works on its own while the
// embedding model is still downloading, or if it fails to load.
import { EMBED_MODEL, INDEX_FILE } from "./config";
import { buildChunks, embedText, indexHash, type Chunk } from "./knowledge";

export type Hit = { chunk: Chunk; score: number; cosine: number; bm25: number };

// bge models want this prefix on queries (not on passages).
const QUERY_PREFIX = "Represent this sentence for searching relevant passages: ";

const STOP = new Set(
  (
    "a an and are as at be been but by can could did do does doing done for from had has have having he her " +
    "hers herself him his how i if in into is it its me my myself of on or our she so than that the their them " +
    "then there these they this those to too us was we were what when where which who whom why will with would " +
    "you your yours aditi chowdhuri ever any anything some something tell about please much many also just " +
    "worked working work used use using know knows shipped ship ships"
  ).split(" ")
);

const SYNONYMS: Record<string, string[]> = {
  k8s: ["kubernetes"],
  js: ["javascript"],
  ts: ["typescript"],
  py: ["python"],
  postgres: ["postgresql"],
  ml: ["machine", "learning", "vision", "transformer"],
  llms: ["llm"],
  genai: ["llm", "ai"],
  cicd: ["ci/cd", "jenkins"],
  amazon: ["aws"],
  paper: ["paper", "publication", "published"],
  papers: ["paper", "publication", "published"],
  school: ["university", "education"],
  degree: ["m.s.", "b.tech", "education"],
  university: ["university", "columbia", "vellore"],
  study: ["education", "m.s", "b.tech", "gpa"],
  studied: ["education", "m.s", "b.tech", "gpa"],
  education: ["education", "m.s", "b.tech", "gpa"],
  college: ["education", "m.s", "b.tech"],
  masters: ["m.s", "university"],
  gpa: ["gpa"],
  teach: ["teaching", "assistant"],
  teaching: ["teaching", "assistant"],
  contact: ["email", "linkedin", "contact"],
  email: ["email", "contact"],
  reach: ["email", "contact"],
  hire: ["strength", "hire"],
  strongest: ["strength"],
  strong: ["strength"],
  strength: ["strength"],
  best: ["strength"],
  top: ["strength"],
  achievement: ["strength", "highlight", "largest"],
  impact: ["strength", "highlight", "faster", "cut"],
  distributed: ["distributed", "queue", "sqs", "worker", "asynchronous", "architecture", "dead-letter"],
  scalable: ["scalable", "scaled", "queue", "multi-worker"],
  scale: ["scalable", "scaled", "queue", "multi-worker"],
  scaling: ["scalable", "scaled", "queue", "multi-worker"],
  architecture: ["architecture", "queue", "asynchronous", "worker"],
  design: ["design", "designed", "architecture"],
  performance: ["performance", "faster", "cut", "stall"],
  optimization: ["optimized", "faster", "cut", "performance"],
  optimize: ["optimized", "faster", "cut", "performance"],
  rag: ["rag", "retrieval", "retrieval-augmented", "grounding"],
  retrieval: ["retrieval", "rag", "search"],
  database: ["database", "postgresql", "mongodb", "dynamodb"],
  databases: ["database", "postgresql", "mongodb", "dynamodb"],
  industry: ["industries", "domain"],
  industries: ["industries", "domain"],
  domain: ["industries", "domain"],
  finance: ["bank", "banking", "financial", "hedging"],
  fintech: ["bank", "banking", "financial"],
  banking: ["bank", "banking", "financial"],
  bofa: ["bank", "america"],
  boa: ["bank", "america"],
  tcs: ["tata", "consultancy"],
  mentor: ["mentorship", "teaching", "student"],
  mentoring: ["mentorship", "teaching", "student"],
  mentored: ["mentorship", "teaching", "student"],
  leadership: ["led", "owned", "mentorship", "largest"],
  lead: ["led", "owned", "mentorship"],
  led: ["led", "owned", "mentorship"]
};

// Synonym lists tokenized like documents, keyed by the stemmed query word.
let SYN_CACHE: Record<string, string[]> | null = null;
function syn(t: string): string[] | undefined {
  SYN_CACHE ??= Object.fromEntries(
    Object.entries(SYNONYMS).map(([k, v]) => [stem(k), [...new Set(v.flatMap((x) => tokenize(x)))]])
  );
  return SYN_CACHE[t];
}

/** Light stemmer shared by documents, queries and synonym lists. */
export function stem(t: string): string {
  return t.length > 3 && t.endsWith("s") && !t.endsWith("ss") ? t.slice(0, -1) : t;
}

export function tokenize(text: string): string[] {
  // Keeps tech names like c++, c#, .net, node.js whole; splits on hyphens and slashes.
  const raw = text.toLowerCase().replace(/(^|[^a-z0-9])\.net\b/g, "$1dotnet").match(/[a-z0-9][a-z0-9+#.]*[a-z0-9+#]|[a-z0-9]/g) ?? [];
  const out: string[] = [];
  for (let t of raw) {
    t = t.replace(/\.+$/, "");
    if (STOP.has(t)) continue;
    out.push(stem(t));
  }
  return out;
}

class BM25 {
  private docs: Map<string, number>[] = [];
  private lens: number[] = [];
  private df = new Map<string, number>();
  private avg = 0;

  constructor(texts: string[]) {
    for (const text of texts) {
      const tf = new Map<string, number>();
      const toks = tokenize(text);
      toks.forEach((t) => tf.set(t, (tf.get(t) ?? 0) + 1));
      tf.forEach((_, t) => this.df.set(t, (this.df.get(t) ?? 0) + 1));
      this.docs.push(tf);
      this.lens.push(toks.length);
    }
    this.avg = this.lens.reduce((a, b) => a + b, 0) / Math.max(this.lens.length, 1);
  }

  has(term: string) {
    return this.df.has(term);
  }

  docFreq(term: string) {
    return this.df.get(term) ?? 0;
  }

  score(terms: string[]): number[] {
    const N = this.docs.length;
    const k1 = 1.4;
    const b = 0.6;
    return this.docs.map((tf, i) => {
      let s = 0;
      for (const t of terms) {
        const f = tf.get(t);
        if (!f) continue;
        const df = this.df.get(t) ?? 0;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        s += (idf * (f * (k1 + 1))) / (f + k1 * (1 - b + (b * this.lens[i]) / this.avg));
      }
      return s;
    });
  }
}

const GENERIC = /^(Profile|About|Highlights|Experience overview|Experience summary|Focus ·)/;

/**
 * Pure hybrid search over the knowledge base (no workers, no network), so the same
 * ranking runs in the browser and in the evaluation script (scripts/eval-rag.ts).
 */
export class HybridSearch {
  private bm25: BM25;
  vectors: Float32Array[] | null = null;

  private skillTokens: (string[] | null)[];

  constructor(readonly chunks: Chunk[]) {
    this.bm25 = new BM25(chunks.map((c) => `${c.title} ${c.text}`));
    // "AWS Neptune" counts as named when the question says "Neptune".
    this.skillTokens = chunks.map((c) => (c.title.startsWith("Skill · ") ? tokenize(c.title.slice(8).replace(/^AWS /, "")) : null));
  }

  /** Query text to embed (bge models want an instruction prefix on queries). */
  static queryText(query: string) {
    return QUERY_PREFIX + query;
  }

  /**
   * Where specific (rare) query terms literally appear in the CV, e.g. "rust" ->
   * the ARISE Lab C-to-Rust bullet. Gives the LLM an explicit anchor for yes/no questions.
   */
  mentions(query: string, max = 3): { term: string; chunk: Chunk }[] {
    const out: { term: string; chunk: Chunk }[] = [];
    const seen = new Set<string>();
    for (const t of tokenize(query)) {
      for (const term of syn(t) ?? [t]) {
        const df = this.bm25.docFreq(term);
        if (df === 0 || df > 6) continue; // skip absent and very common words
        const chunk = this.chunks.find((c) => tokenize(c.snippet).includes(term) && c.snippet.length < 500);
        if (chunk && !seen.has(chunk.id)) {
          seen.add(chunk.id);
          out.push({ term: t, chunk });
        }
        if (out.length >= max) return out;
      }
    }
    return out;
  }

  /** The search terms after tokenizing, stemming and synonym expansion. */
  queryTerms(query: string): string[] {
    return tokenize(query).flatMap((t) => syn(t) ?? [t]);
  }

  /** Content words in the query that do appear in the CV. */
  knownTerms(query: string): string[] {
    return tokenize(query).filter((t) => (syn(t) ?? [t]).some((s) => this.bm25.has(s)));
  }

  /** Content words in the query that appear nowhere in the CV. */
  unknownTerms(query: string): string[] {
    return tokenize(query).filter((t) => t.length > 1 && !this.bm25.has(t) && !(syn(t) ?? []).some((s) => this.bm25.has(s)));
  }

  /** Ranks chunks for a query; `qVec` is the query embedding, or null for keyword-only search. */
  rank(query: string, qVec: Float32Array | null, k = 6): Hit[] {
    // A synonym entry replaces the word (list the word itself to keep it too).
    const terms = tokenize(query).flatMap((t) => syn(t) ?? [t]);
    const bm = this.bm25.score(terms);
    const qTerms = new Set([...terms, ...tokenize(query)]);

    let cos: number[] = new Array(this.chunks.length).fill(0);
    if (qVec && this.vectors) {
      cos = this.vectors.map((v) => {
        let s = 0;
        for (let i = 0; i < v.length; i++) s += v[i] * qVec[i];
        return s;
      });
    }

    // Reciprocal rank fusion of the two rankings.
    const rankOf = (scores: number[]) => {
      const order = scores.map((s, i) => [s, i] as const).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]);
      const r = new Map<number, number>();
      order.forEach(([, i], pos) => r.set(i, pos));
      return r;
    };
    const rb = rankOf(bm);
    const rc = rankOf(cos);
    const K = 30;
    const fused = this.chunks.map((chunk, i) => {
      let score = 0;
      if (rb.has(i)) score += 1 / (K + rb.get(i)!);
      if (rc.has(i)) score += 1 / (K + rc.get(i)!);
      // Broad summaries match almost anything; let specific evidence rank first.
      if (GENERIC.test(chunk.title)) score *= 0.8;
      // A "Skill · X" chunk only ranks high when the question names that skill.
      const skill = this.skillTokens[i];
      if (skill && !skill.every((t) => qTerms.has(t))) score *= 0.5;
      return { chunk, score, cosine: cos[i], bm25: bm[i] };
    });
    fused.sort((a, b) => b.score - a.score);

    // Drop near-duplicates (e.g. a role summary and the bullet it already contains).
    const picked: Hit[] = [];
    const seen = new Set<string>();
    for (const h of fused) {
      if (h.score <= 0) break;
      const toks = new Set(tokenize(h.chunk.snippet));
      let overlap = 0;
      toks.forEach((t) => seen.has(t) && overlap++);
      if (toks.size > 0 && overlap / toks.size > 0.85) continue;
      toks.forEach((t) => seen.add(t));
      picked.push(h);
      if (picked.length >= k) break;
    }
    return picked;
  }
}

type EmbedStatus = "idle" | "loading" | "ready" | "error";

/** Browser retriever: loads the prebuilt index and embeds queries in a Web Worker. */
export class Retriever {
  readonly index = new HybridSearch(buildChunks());
  readonly chunks = this.index.chunks;
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, (v: Float32Array[] | Error) => void>();
  private ready: Promise<void> | null = null;
  status: EmbedStatus = "idle";
  onStatus: (s: EmbedStatus, progress?: number) => void = () => {};

  /** Starts downloading the embedding model and loading the vector index. */
  warmUp(): Promise<void> {
    this.ready ??= this.init();
    return this.ready;
  }

  private setStatus(s: EmbedStatus, progress?: number) {
    this.status = s;
    this.onStatus(s, progress);
  }

  private async init() {
    try {
      this.setStatus("loading", 0);
      this.worker = new Worker(new URL("./embed.worker.ts", import.meta.url), { type: "module" });
      this.worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === "progress") return this.setStatus("loading", m.progress);
        const done = this.pending.get(m.id);
        if (!done) return;
        this.pending.delete(m.id);
        if (m.type === "error") return done(new Error(m.error));
        const data = m.data as Float32Array;
        const out: Float32Array[] = [];
        for (let i = 0; i < data.length; i += m.dim) out.push(data.subarray(i, i + m.dim));
        done(out);
      };
      const texts = this.chunks.map(embedText);
      // Prefer the index built at deploy time; the model is still needed for queries.
      const [prebuilt] = await Promise.all([this.loadIndex(texts), this.embed(["warm up"])]);
      this.index.vectors = prebuilt ?? (await this.embedInBatches(texts));
      this.setStatus("ready");
    } catch (err) {
      console.warn("Embedding model unavailable, using keyword search only.", err);
      this.setStatus("error");
    }
  }

  private async loadIndex(texts: string[]): Promise<Float32Array[] | null> {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}${INDEX_FILE}`);
      if (!res.ok) return null;
      const idx = await res.json();
      if (idx.hash !== indexHash(EMBED_MODEL, texts) || idx.count !== texts.length) return null;
      const bin = atob(idx.vectors);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const flat = new Float32Array(bytes.buffer);
      return Array.from({ length: idx.count }, (_, i) => flat.subarray(i * idx.dim, (i + 1) * idx.dim));
    } catch {
      return null;
    }
  }

  // Fallback when the prebuilt index is missing or stale: small batches of
  // similar-length texts, so short chunks aren't padded to the longest one.
  private async embedInBatches(texts: string[]): Promise<Float32Array[]> {
    const order = texts.map((t, i) => i).sort((a, b) => texts[a].length - texts[b].length);
    const out: Float32Array[] = new Array(texts.length);
    for (let i = 0; i < order.length; i += 8) {
      const ids = order.slice(i, i + 8);
      const vecs = await this.embed(ids.map((j) => texts[j]));
      ids.forEach((j, k) => (out[j] = vecs[k]));
    }
    return out;
  }

  private embed(texts: string[]): Promise<Float32Array[]> {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, (v) => (v instanceof Error ? reject(v) : resolve(v)));
      this.worker!.postMessage({ id, texts });
    });
  }

  mentions(query: string, max = 3) {
    return this.index.mentions(query, max);
  }

  knownTerms(query: string) {
    return this.index.knownTerms(query);
  }

  queryTerms(query: string) {
    return this.index.queryTerms(query);
  }

  unknownTerms(query: string) {
    return this.index.unknownTerms(query);
  }

  async search(query: string, k = 6): Promise<Hit[]> {
    let q: Float32Array | null = null;
    if (this.status === "ready" && this.index.vectors) {
      try {
        [q] = await this.embed([HybridSearch.queryText(query)]);
      } catch {
        /* fall back to keyword scores */
      }
    }
    return this.index.rank(query, q, k);
  }
}
