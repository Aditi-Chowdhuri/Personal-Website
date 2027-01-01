// Answer composition and verification for the ask-aditi RAG pipeline. Pure functions
// (no DOM, no workers), shared by the chat UI and the evaluation script.
//
//   composeQuick  extractive short + detailed answers straight from retrieved chunks
//   attribute     post-hoc citation: every generated sentence must be supported by an
//                 excerpt; supported ones get [n], unsupported ones are dropped
import { profile, timeline } from "../data/content";
import { shortOrgName } from "./prompts";
import type { Chunk } from "./knowledge";
import { tokenize, type Hit } from "./retrieval";

/** The minimal retriever surface these functions need (HybridSearch and Retriever both fit). */
export type TermIndex = {
  mentions(query: string): unknown[];
  unknownTerms(query: string): string[];
  knownTerms(query: string): string[];
};

/**
 * The excerpts an answer is grounded in (also shown as numbered sources). With exact keyword
 * matches available, weak semantic-only matches are dropped: a small model would cite them.
 */
export function groundingHits(hits: Hit[], question?: string): Hit[] {
  const exact = hits.some((h) => h.bm25 > 0);
  let kept = hits.filter((h) => !exact || h.bm25 > 0 || h.cosine >= 0.75);
  // Metadata filter: a question that names an organization ("at EXL") is answered only
  // from excerpts about that organization, when there are any.
  const org = question ? focusOrg(question) : null;
  if (org) {
    const about = kept.filter((h) => org.match.test(`${h.chunk.title} ${h.chunk.text}`));
    // Prefer the organization's own entries over cross-cutting summaries that mention it.
    const own = about.filter((h) => !SUMMARY.test(h.chunk.title));
    if (own.length >= 2) kept = own;
    else if (about.length) kept = about;
  }
  return kept.slice(0, 4);
}

const SUMMARY = /^(Profile|About|Highlights|Skills|Strengths|Industries|Experience (overview|summary)|Focus ·)/;

const ORG_ALIASES: Record<string, string> = { bofa: "Bank of America", boa: "Bank of America", tcs: "Tata", vit: "Vellore", exlservice: "EXL" };

// Each employer or school, matched by its short name or its first distinctive word.
const ORGS = [...new Set(timeline.map((t) => shortOrgName(t.org)))].map((name) => {
  const first = name.split(/\s+/)[0];
  const words = [name, ...(first.length >= 3 && !/^(bank|the)$/i.test(first) ? [first] : [])];
  const aliases = Object.entries(ORG_ALIASES).filter(([, v]) => name.startsWith(v)).map(([k]) => k);
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\&]/g, "\\$&");
  return {
    name,
    inQuestion: new RegExp(`\\b(${[...words, ...aliases].map(esc).join("|")})\\b`, "i"),
    match: new RegExp(`\\b(${words.map(esc).join("|")})\\b`, "i")
  };
});

/** The organization a question is about ("What did she do at EXL?" -> EXL), if exactly one. */
export function focusOrg(question: string): { name: string; match: RegExp } | null {
  const found = ORGS.filter((o) => o.inQuestion.test(question));
  return found.length === 1 ? found[0] : null;
}

export const YES_NO = /^(has|have|did|does|do|is|was|can|could|any|would)\b/i;

// Words too general to prove anything ("experience" appears everywhere).
export const VAGUE = new Set([
  "experience", "work", "worked", "working", "use", "used", "using", "know", "skill", "build", "built", "done",
  "ever", "familiar", "background", "job", "role", "project", "yes", "cv", "resume", "her", "she"
]);

/** Splits prose into sentences without breaking "Vol. 12" or "2.5x". */
export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z"(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** The first sentence or two of a snippet, about `max` characters. */
export function lead(text: string, max = 200): string {
  const out: string[] = [];
  let len = 0;
  for (const s of sentences(text)) {
    if (out.length && len + s.length > max) break;
    out.push(s);
    len += s.length + 1;
  }
  const r = out.join(" ");
  return r.length > max + 100 ? r.slice(0, max).replace(/\s+\S*$/, "") + "…" : r;
}

export function notInCvText(terms: string[]): string {
  const what = terms.length ? terms.map((t) => `"${t}"`).join(", ") : "that";
  return `Aditi's CV doesn't mention ${what}. Try asking about her skills, roles, projects, research or education, or email her at ${profile.email}.`;
}

/** Whether nothing in the question appears in the CV, so no answer should be attempted. */
export function outOfScope(question: string, hits: Hit[], idx: TermIndex): boolean {
  const content = tokenize(question);
  const unknown = idx.unknownTerms(question);
  const weak = hits.length === 0 || (hits.every((h) => h.bm25 === 0) && (hits[0]?.cosine ?? 0) < 0.72);
  return weak || (content.length > 0 && unknown.length === content.length && (hits[0]?.cosine ?? 0) < 0.78);
}

/** Whether a specific (non-vague) term from the question appears word for word in the excerpts. */
export function namedInEvidence(question: string, sources: Chunk[], idx: TermIndex): boolean {
  const terms = idx.knownTerms(question).filter((t) => !VAGUE.has(t));
  if (!terms.length) return false;
  return sources.some((c) => {
    const toks = new Set(tokenize(`${c.title} ${c.text}`));
    return terms.some((t) => toks.has(t));
  });
}

const ROLE_HEADER = / · (Current|Work|Internship|Research|Teaching|Education)$/;

export type Composed = {
  kind: "answer" | "not-in-cv";
  short: string;
  long?: string;
  sources: Chunk[];
  /** A yes/no question whose specific term is on the CV word for word. */
  exact: boolean;
};

/**
 * Extractive answer with no LLM: a one-or-two sentence short answer from the best excerpt,
 * and a detailed answer listing every grounded excerpt. Citations [n] index `sources`.
 */
export function composeQuick(question: string, hits: Hit[], idx: TermIndex): Composed {
  if (outOfScope(question, hits, idx)) {
    return { kind: "not-in-cv", short: notInCvText(idx.unknownTerms(question)), sources: [], exact: false };
  }
  const grounded = groundingHits(hits, question);
  const sources = grounded.map((h) => h.chunk);
  const yesNo = YES_NO.test(question.trim());
  // A skill named in the question that is on her CV is a confident "yes", and so is a
  // rare term from the question that appears word for word in the CV.
  const skillHit = grounded[0]?.chunk.title.startsWith("Skill · ") && grounded[0].bm25 > 0;
  const exact = !!skillHit || idx.mentions(question).length > 0;

  // For "what did she do at X" style questions, the role line (title, place, dates and
  // first bullet) summarises better than any single bullet.
  const roleQ = !yesNo && /\b(at|role|job|position|title|do for)\b/i.test(question);
  const headerAt = roleQ ? sources.findIndex((c) => ROLE_HEADER.test(c.title)) : -1;
  const leadAt = headerAt >= 0 ? headerAt : 0;
  const isHeader = ROLE_HEADER.test(sources[leadAt].title);
  const prefix = yesNo ? (exact ? "Yes. " : "Closest match in her CV: ") : "";
  // A role line's first sentence is only title and dates, so take the next one too.
  const short = `${prefix}${lead(sources[leadAt].snippet, isHeader ? 340 : 200)} [${leadAt + 1}]`;

  // Detailed: every excerpt once, each with its own citation. A role line that already
  // contains other excerpts (its bullets) is cut down to what only it says (title, dates),
  // and role lines go first so the answer opens with where and when.
  const items = sources
    .map((c, i) => {
      let text = c.snippet;
      for (const o of sources) if (o !== c && o.snippet.length < text.length && text.includes(o.snippet)) text = text.replace(o.snippet, "");
      text = text.replace(/\s{2,}/g, " ").trim();
      // Section summaries run to a paragraph; a detailed answer line stays readable.
      if (text.length > 420) text = lead(text, 320);
      return { text, n: i + 1, header: ROLE_HEADER.test(c.title) };
    })
    .filter((x) => x.text.length > 15)
    .sort((a, b) => Number(b.header) - Number(a.header));
  const intro = yesNo
    ? exact
      ? "Yes. Here's where it shows up in Aditi's CV:"
      : "Here's the closest match in Aditi's CV:"
    : "Here's what Aditi's CV says:";
  const long = [intro, ...items.map(({ text, n }) => `- ${text} [${n}]`)].join("\n");
  return { kind: "answer", short, long, sources, exact };
}

export type Attribution = {
  text: string;
  /** Sentences that carry a claim, and how many of them an excerpt supports. */
  total: number;
  supported: number;
  dropped: string[];
};

/**
 * Post-hoc citation for generated text. Each sentence's content words are matched against
 * each excerpt; a sentence is supported when at least half of its content words (or three
 * of them) appear in one excerpt. Supported sentences get that excerpt's [n]; unsupported
 * ones are removed. Headings ending in ":" and content-free sentences ("Yes.") pass through.
 */
/** Removes filler small models add ("..., which is mentioned in her CV"). */
export function tidy(text: string): string {
  return text
    .replace(/,?\s*(which|as|this|that) (is |was )?(mentioned|stated|listed|noted|shown|described) in (her|the) (cv|resume|excerpts?)\b/gi, "")
    .replace(/\s*\(?according to (her|the) (cv|resume|excerpts?)\)?,?/gi, "")
    .replace(/\s+([.,;])/g, "$1")
    .replace(/^[ \t]+/gm, "")
    // Re-capitalize a sentence whose opening words were removed.
    .replace(/(^|[.!?]\s+)([a-z])/gm, (_, p: string, c: string) => p + c.toUpperCase());
}

export function attribute(answer: string, sources: Chunk[]): Attribution {
  const srcToks = sources.map((c) => new Set(tokenize(`${c.title} ${c.text}`)));
  let total = 0;
  let supported = 0;
  const dropped: string[] = [];
  const out: string[] = [];

  for (const line of tidy(answer.replace(/\s*\[\d+\]/g, "")).split("\n")) {
    const m = line.match(/^(\s*(?:[-*•]|\d+\.)\s+)(.*)$/);
    const bullet = m ? m[1] : "";
    const body = m ? m[2] : line;
    if (!body.trim()) {
      out.push("");
      continue;
    }
    const kept: string[] = [];
    for (const s of sentences(body)) {
      const toks = [...new Set(tokenize(s))].filter((t) => !VAGUE.has(t));
      if (!toks.length || /:\s*$/.test(s)) {
        kept.push(s);
        continue;
      }
      total++;
      let best = -1;
      let bestN = 0;
      srcToks.forEach((T, j) => {
        const n = toks.filter((t) => T.has(t)).length;
        if (n > bestN) {
          bestN = n;
          best = j;
        }
      });
      if (best >= 0 && (bestN / toks.length >= 0.5 || bestN >= 3)) {
        supported++;
        kept.push(s.replace(/([.!?]*)$/, ` [${best + 1}]$1`));
      } else {
        dropped.push(s);
      }
    }
    if (kept.length) out.push(bullet + kept.join(" "));
  }
  return { text: out.join("\n").replace(/\n{3,}/g, "\n\n").trim(), total, supported, dropped };
}

// Small models sometimes deny what the excerpts show ("her CV doesn't mention Rust").
export const DENIAL =
  /\b(doesn'?t|does not|isn'?t|is not|not|no)\b[^.]{0,40}\b(mention|mentioned|cover|covered|list|listed|include|included|information|indicate|specify|specified)\b/i;

// Verb forms ("created", "written") aren't evidence of anything missing from the CV;
// a missing noun such as "git" or "langchain" is.
export const isThing = (t: string) => !/(ed|ing|en)$/.test(t);

/** What the chat shows under "How this was answered". */
export type Trace = {
  route: "intent" | "not-in-cv" | "retrieval";
  intent?: string;
  query?: string;
  rewritten?: boolean;
  terms?: string[];
  search?: string;
  hits?: { title: string; bm25: number; cosine: number; score: number; used: boolean }[];
  guards: string[];
  retrieveMs?: number;
  generator?: string;
  generateMs?: number;
  tokens?: { prompt: number; completion: number; decodePerSec?: number; firstTokenS?: number };
  grounding?: { supported: number; total: number };
  /** The detailed AI answer, when one was generated. */
  detail?: {
    generateMs: number;
    tokens?: { prompt: number; completion: number; decodePerSec?: number; firstTokenS?: number };
    grounding: { supported: number; total: number };
  };
};
