import { useCallback, useEffect, useRef, useState } from "react";
import type { MLCEngineInterface } from "@mlc-ai/web-llm";
import type { TabId } from "../App";
import { docUrl, documents } from "../data/content";
import type { Chunk } from "../chat/knowledge";
import { Retriever } from "../chat/retrieval";
import {
  attribute,
  composeQuick,
  DENIAL,
  focusOrg,
  groundingHits,
  isThing,
  namedInEvidence,
  type Trace
} from "../chat/answer";
import {
  generateAnswer,
  isDownloadError,
  loadLLM,
  MODELS,
  preferLite,
  probeGPU,
  resetLLM,
  warmUp,
  type AnswerLength,
  type GenStats,
  type Tier
} from "../chat/llm";
import { answerIntent, type DocAction } from "../chat/intents";
import { DownloadIcon, ExternalIcon, SparkleIcon } from "./icons";

// What a detailed AI answer needs, kept with the short answer until someone expands it.
type GenCtx = {
  question: string;
  sources: Chunk[];
  prev?: string;
  mentions: { term: string; chunk: Chunk }[];
  /** The extractive detailed answer, used without the LLM or if generation fails. */
  fallback: string;
};

type Msg = {
  id: number;
  role: "user" | "assistant";
  /** The user's question, or the short answer. */
  text: string;
  long?: string;
  longBusy?: boolean;
  expandable?: boolean;
  expanded?: boolean;
  sources?: Chunk[];
  actions?: DocAction[];
  pending?: boolean;
  trace?: Trace;
  gen?: GenCtx;
};
type AiState = "off" | "unsupported" | "loading" | "warming" | "ready" | "error";

// Questions recruiters and hiring managers typically open with.
const SUGGESTIONS = [
  "Give me a 30-second summary",
  "How many years of experience?",
  "What AI work has she shipped?",
  "Why should we hire her?",
  "How does this chatbot work?",
  "Download her resume"
];

const AI_PREF_KEY = "ask-aditi.ai";
const LENGTH_KEY = "ask-aditi.length";

let retriever: Retriever | null = null;
const getRetriever = () => (retriever ??= new Retriever());

// The site avoids em dashes; keep model output consistent with that.
const noEmDash = (s: string) => s.replace(/\s*—\s*/g, ", ");

const fmtMs = (ms?: number) => (ms === undefined ? "" : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);

// Minimal renderer for answers: "- " bullets, **bold** and [n] citations.
function RichText({ text, sources, onCite }: { text: string; sources?: Chunk[]; onCite?: (c: Chunk) => void }) {
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*|\[\d+\])/g).map((p, i) => {
      if (p.startsWith("**") && p.endsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
      const c = p.match(/^\[(\d+)\]$/);
      const src = c ? sources?.[Number(c[1]) - 1] : undefined;
      if (c && src) {
        return (
          <button key={i} className="cite" onClick={() => onCite?.(src)} title={`Source ${c[1]}: ${src.title}`}>
            {c[1]}
          </button>
        );
      }
      return p;
    });
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={`u${blocks.length}`}>
          {list.map((l, i) => (
            <li key={i}>{inline(l)}</li>
          ))}
        </ul>
      );
      list = [];
    }
  };
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)/);
    if (m) list.push(m[1]);
    else {
      flush();
      if (line.trim()) blocks.push(<p key={`p${blocks.length}`}>{inline(line)}</p>);
    }
  }
  flush();
  return <>{blocks}</>;
}

// "How this was answered": the RAG pipeline for one reply, with real scores and timings.
function TraceView({ t }: { t: Trace }) {
  const used = t.hits?.filter((h) => h.used).length ?? 0;
  const generated = !!t.generator && t.generator !== "extractive";
  const steps = [
    { name: "Route", on: true, note: t.route === "intent" ? `fixed answer: ${t.intent}` : "no fixed rule matched" },
    { name: "Retrieve", on: t.route !== "intent", note: t.search ? `${t.search}, ${fmtMs(t.retrieveMs)}` : "" },
    { name: "Ground", on: t.route === "retrieval", note: t.hits ? `${used} of ${t.hits.length} excerpts kept` : "" },
    {
      name: "Generate",
      on: generated,
      note: generated ? `${t.generator}, ${fmtMs(t.generateMs)}` : t.route === "retrieval" ? "extractive (no LLM)" : "not needed"
    },
    {
      name: "Verify",
      on: !!t.grounding,
      note: t.grounding ? `${t.grounding.supported}/${t.grounding.total} sentences supported` : ""
    }
  ];
  return (
    <div className="trace">
      <ol className="trace-steps">
        {steps.map((s) => (
          <li key={s.name} className={s.on ? "on" : ""} title={s.note}>
            <span className="trace-step-name">{s.name}</span>
            {s.note && <span className="trace-step-note">{s.note}</span>}
          </li>
        ))}
      </ol>
      {t.query && (
        <div className="trace-row">
          <span className="trace-k">query</span>
          <span>
            "{t.query}"{t.rewritten && <em> (follow-up: joined with the previous question)</em>}
          </span>
        </div>
      )}
      {t.terms && t.terms.length > 0 && (
        <div className="trace-row">
          <span className="trace-k">terms</span>
          <span className="trace-terms">{t.terms.join(" · ")}</span>
        </div>
      )}
      {t.hits && t.hits.length > 0 && (
        <table className="trace-table">
          <thead>
            <tr>
              <th>#</th>
              <th>chunk</th>
              <th title="Keyword relevance (BM25)">bm25</th>
              <th title="Embedding similarity (bge-small, cosine)">cos</th>
              <th title="Reciprocal rank fusion score (x100)">rrf</th>
            </tr>
          </thead>
          <tbody>
            {t.hits.map((h, i) => (
              <tr key={i} className={h.used ? "" : "dropped"} title={h.used ? "Used as an excerpt" : "Dropped by the grounding filter"}>
                <td>{i + 1}</td>
                <td className="trace-title">{h.title}</td>
                <td>{h.bm25.toFixed(1)}</td>
                <td>{h.cosine ? h.cosine.toFixed(2) : "–"}</td>
                <td>{(h.score * 100).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {t.tokens && (
        <div className="trace-row">
          <span className="trace-k">tokens</span>
          <span>
            {t.tokens.prompt} in, {t.tokens.completion} out
            {t.tokens.firstTokenS !== undefined && `, first token ${t.tokens.firstTokenS.toFixed(1)} s`}
            {t.tokens.decodePerSec !== undefined && t.tokens.completion >= 8 && `, ${t.tokens.decodePerSec.toFixed(1)} tok/s`}
          </span>
        </div>
      )}
      {t.detail && (
        <div className="trace-row">
          <span className="trace-k">detailed</span>
          <span>
            {fmtMs(t.detail.generateMs)}
            {t.detail.tokens && `, ${t.detail.tokens.completion} tokens`}, {t.detail.grounding.supported}/{t.detail.grounding.total} sentences
            supported
          </span>
        </div>
      )}
      {t.guards.length > 0 && (
        <ul className="trace-guards">
          {t.guards.map((g, i) => (
            <li key={i}>{g}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate: (tab: TabId) => void;
  /** A question sent from an "Ask" button on a card; `n` changes on every click. */
  prompt?: { text: string; n: number } | null;
};

type NetInfo = { saveData?: boolean; effectiveType?: string };

// Phones and data-saver or slow connections skip the ~35 MB semantic search model:
// keyword search alone gets nearly all of the recruiter eval questions right.
function dataSaver(): boolean {
  const c = (navigator as unknown as { connection?: NetInfo }).connection;
  return !!c?.saveData || /2g|3g/.test(c?.effectiveType ?? "") || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
}

let nextId = 1;

export default function ChatBot({ open, onOpenChange, onNavigate, prompt }: Props) {
  const [lite] = useState(dataSaver);
  const [length, setLength] = useState<AnswerLength>(() => (localStorage.getItem(LENGTH_KEY) === "long" ? "long" : "short"));
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      id: 0,
      role: "assistant",
      text: "Hi! I'm Aditi's portfolio assistant. Ask about her experience, skills, projects or availability. I only answer from her resume and CV."
    }
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [searchReady, setSearchReady] = useState(false);
  const [ai, setAi] = useState<AiState>("off");
  const [aiProgress, setAiProgress] = useState(0);
  const [tier, setTier] = useState<Tier>("full");
  // Why AI mode isn't running: a failed download, or the GPU failing even with the light model.
  const [aiFail, setAiFail] = useState<"download" | "gpu">("gpu");
  // Set when a GPU crash made us switch to the lighter model.
  const [switched, setSwitched] = useState(false);
  const llmRef = useRef<MLCEngineInterface | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const msgsRef = useRef(msgs);
  useEffect(() => {
    msgsRef.current = msgs;
  }, [msgs]);

  const patch = (id: number, p: Partial<Msg>) => setMsgs((ms) => ms.map((m) => (m.id === id ? { ...m, ...p } : m)));

  const chooseLength = (l: AnswerLength) => {
    setLength(l);
    localStorage.setItem(LENGTH_KEY, l);
  };

  // Loads the model size that suits this GPU. If the GPU gives up (usually "device lost"
  // from running out of memory), it retries once with the lighter model and remembers that.
  const enableAi = useCallback(async (start?: Tier) => {
    const gpu = await probeGPU();
    if (!gpu.ok) {
      setAi("unsupported");
      return;
    }
    let t: Tier = start ?? gpu.tier;
    for (;;) {
      setTier(t);
      setAi("loading");
      setAiProgress(0);
      try {
        const llm = await loadLLM(t, gpu.f16, (p) => setAiProgress(p));
        setAi("warming");
        await warmUp(llm);
        llmRef.current = llm;
        localStorage.setItem(AI_PREF_KEY, "1");
        setAi("ready");
        return;
      } catch (err) {
        console.error(err);
        resetLLM();
        llmRef.current = null;
        if (isDownloadError(err)) {
          setAiFail("download");
          break;
        }
        if (t === "full") {
          preferLite();
          setSwitched(true);
          t = "lite";
          continue;
        }
        setAiFail("gpu");
        break;
      }
    }
    setAi("error");
  }, []);

  // Generation failed mid-answer (usually "device lost"): drop the engine and reload with
  // the lighter model if we weren't already on it.
  const onGpuFailure = (err: unknown) => {
    console.error(err);
    resetLLM();
    llmRef.current = null;
    if (tier === "full") {
      preferLite();
      setSwitched(true);
      void enableAi("lite");
    } else {
      setAiFail("gpu");
      setAi("error");
    }
  };

  // Before the visitor opts in, show the size of the model this device would get,
  // or say up front that AI mode isn't available here.
  useEffect(() => {
    if (!open || ai !== "off") return;
    void probeGPU().then((g) => (g.ok ? setTier(g.tier) : setAi("unsupported")));
  }, [open, ai]);

  // On first open: start the embedding model, and reload the LLM if the visitor enabled it before.
  useEffect(() => {
    if (!open) return;
    const r = getRetriever();
    r.onStatus = (s) => setSearchReady(s === "ready");
    if (!lite) r.warmUp();
    if (ai === "off" && localStorage.getItem(AI_PREF_KEY) === "1") void enableAi();
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [open, ai, enableAi, lite]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onOpenChange(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  /** Streams the detailed AI answer for a reply, then verifies and cites it. */
  async function generateLong(id: number, gen: GenCtx, trace?: Trace) {
    const llm = llmRef.current;
    if (!llm) {
      patch(id, { long: gen.fallback });
      return;
    }
    patch(id, { longBusy: true });
    try {
      const t0 = performance.now();
      let text = "";
      let stats: GenStats | undefined;
      for await (const d of generateAnswer(llm, gen.question, gen.sources, {
        length: "long",
        prev: gen.prev,
        mentions: gen.mentions,
        onStats: (s) => (stats = s)
      })) {
        text += d;
        patch(id, { long: noEmDash(text) });
      }
      const att = attribute(noEmDash(text.trim()), gen.sources);
      const ok = att.text && !(att.total > 0 && att.supported === 0);
      const guards = [...(trace?.guards ?? [])];
      let long = ok ? att.text : gen.fallback;
      if (!ok) guards.push("Detailed answer: no sentence was supported by the excerpts, so the CV lines are shown instead");
      else {
        if (att.dropped.length)
          guards.push(`Detailed answer: removed ${att.dropped.length} unsupported sentence${att.dropped.length > 1 ? "s" : ""}: "${att.dropped.join('" "')}"`);
        // A thin detailed answer (small models sometimes write one line): list the cited CV lines under it.
        if (att.supported < 3) {
          long = `${att.text}\nFrom her CV:\n${gen.fallback.split("\n").slice(1).join("\n")}`;
          guards.push(`Detailed answer had ${att.supported} supported sentence${att.supported === 1 ? "" : "s"}, so the cited CV lines are listed under it`);
        }
      }
      patch(id, {
        long,
        longBusy: false,
        trace: trace && {
          ...trace,
          guards,
          detail: { generateMs: performance.now() - t0, tokens: stats, grounding: { supported: att.supported, total: att.total } }
        }
      });
    } catch (err) {
      patch(id, { long: gen.fallback, longBusy: false });
      onGpuFailure(err);
    }
  }

  async function toggleDetail(id: number) {
    const m = msgsRef.current.find((x) => x.id === id);
    if (!m) return;
    if (m.expanded) return patch(id, { expanded: false });
    patch(id, { expanded: true });
    if (m.long || m.longBusy || !m.gen) return;
    if (busy || !(ai === "ready" && llmRef.current)) return patch(id, { long: m.gen.fallback });
    setBusy(true);
    try {
      await generateLong(id, m.gen, m.trace);
    } finally {
      setBusy(false);
    }
  }

  async function ask(question: string) {
    question = question.trim();
    if (!question) return;
    if (busy) {
      setInput(question); // still answering: leave it ready to send
      return;
    }
    setInput("");
    setBusy(true);

    const prev = [...msgsRef.current].reverse().find((m) => m.role === "user" && m.id !== 0)?.text;
    const id = nextId++;
    setMsgs((m) => [...m, { id: nextId++, role: "user", text: question }, { id, role: "assistant", text: "", pending: true }]);
    const detailed = length === "long";

    try {
      const r = getRetriever();
      // Screening questions (visa, salary, availability, years, documents, contact...) and
      // unknown employers get fixed answers: never left to a model to guess.
      const intent = answerIntent(question);
      if (intent) {
        patch(id, {
          text: intent.short,
          long: intent.long,
          expandable: !!intent.long,
          expanded: detailed && !!intent.long,
          actions: intent.actions,
          pending: false,
          trace: { route: "intent", intent: intent.intent, guards: ["Matched a fixed rule: answered without retrieval or a model, so nothing can be invented"] }
        });
        return;
      }

      // Follow-ups with nothing CV-specific of their own ("what about there?") borrow the previous question.
      const query = prev && r.knownTerms(question).length === 0 ? `${prev} ${question}` : question;
      const t0 = performance.now();
      // A question naming an organization searches deeper, so the filter has enough to keep.
      const hits = await r.search(query, focusOrg(question) ? 12 : 6);
      const retrieveMs = performance.now() - t0;
      const grounded = groundingHits(hits, question);
      const org = focusOrg(question);
      const sources = grounded.map((h) => h.chunk);
      const usedIds = new Set(sources.map((c) => c.id));
      const trace: Trace = {
        route: "retrieval",
        query,
        rewritten: query !== question,
        terms: r.queryTerms(query),
        search: r.status === "ready" ? "hybrid BM25 + embeddings (RRF)" : "keyword BM25",
        hits: hits.map((h) => ({ title: h.chunk.title, bm25: h.bm25, cosine: h.cosine, score: h.score, used: usedIds.has(h.chunk.id) })),
        guards: org ? [`The question names ${org.name}, so only excerpts about ${org.name} are used`] : [],
        retrieveMs
      };

      const quick = composeQuick(question, hits, r);
      if (quick.kind === "not-in-cv") {
        patch(id, {
          text: quick.short,
          pending: false,
          trace: { ...trace, route: "not-in-cv", guards: ["No term from the question appears in the CV, so no answer is attempted"] }
        });
        return;
      }

      const llm = ai === "ready" ? llmRef.current : null;
      if (!llm) {
        patch(id, {
          text: quick.short,
          long: quick.long,
          expandable: true,
          expanded: detailed,
          sources,
          pending: false,
          trace: { ...trace, generator: "extractive" }
        });
        return;
      }

      const gen: GenCtx = { question, sources, prev, mentions: r.mentions(question), fallback: quick.long ?? quick.short };
      try {
        const g0 = performance.now();
        let text = "";
        let stats: GenStats | undefined;
        for await (const d of generateAnswer(llm, question, sources, {
          length: "short",
          prev,
          mentions: gen.mentions,
          onStats: (s) => (stats = s)
        })) {
          text += d;
          patch(id, { text: noEmDash(text) });
        }
        const raw = noEmDash(text.trim());
        const att = attribute(raw, sources);
        const guards: string[] = [...trace.guards];
        let short = att.text;
        if (!raw || (att.total > 0 && att.supported === 0)) {
          guards.push("No generated sentence was supported by the excerpts, so the best CV line is shown instead");
          short = quick.short;
        } else if (att.total === 0) {
          // e.g. a bare "Yes": nothing to verify or cite, so show the cited CV line behind it.
          guards.push(`The model's answer ("${raw.slice(0, 40)}") had no checkable facts, so the cited CV line is shown instead`);
          short = quick.short;
        } else if (DENIAL.test(raw) && namedInEvidence(question, sources, r)) {
          guards.push("The model said the CV doesn't cover this, but the question's term is in the excerpts: showing the CV line instead");
          short = quick.short;
        } else if (/^yes\b/i.test(raw) && r.unknownTerms(question).some(isThing)) {
          guards.push(`The model said yes, but "${r.unknownTerms(question).join('", "')}" appears nowhere in the CV: showing the closest CV line instead`);
          short = quick.short;
        } else if (att.dropped.length) {
          guards.push(`Removed ${att.dropped.length} unsupported sentence${att.dropped.length > 1 ? "s" : ""}: "${att.dropped.join('" "')}"`);
        }
        const done: Trace = {
          ...trace,
          generator: MODELS[tier].label,
          generateMs: performance.now() - g0,
          tokens: stats,
          grounding: { supported: att.supported, total: att.total },
          guards
        };
        patch(id, { text: short, sources, pending: false, expandable: true, expanded: detailed, gen, trace: done });
        if (detailed) await generateLong(id, gen, done);
      } catch (err) {
        patch(id, {
          text: quick.short,
          long: quick.long,
          expandable: true,
          expanded: detailed,
          sources,
          pending: false,
          trace: { ...trace, generator: "extractive", guards: ["The AI model stopped mid-answer, so this reply comes straight from the CV"] }
        });
        onGpuFailure(err);
      }
    } catch (err) {
      console.error(err);
      patch(id, { text: "Something went wrong answering that. Please try again.", pending: false });
    } finally {
      setBusy(false);
    }
  }

  // Questions from "Ask" buttons on cards. A ref keeps the effect on the latest ask().
  const askRef = useRef(ask);
  useEffect(() => {
    askRef.current = ask;
  });
  useEffect(() => {
    if (prompt) void askRef.current(prompt.text);
  }, [prompt]);

  const modeLabel =
    ai === "ready"
      ? `AI answers · ${MODELS[tier].label} on your device`
      : `Quick answers · ${searchReady ? "semantic + keyword search" : lite ? "keyword search (data saver)" : "keyword search"}`;

  const cite = (c: Chunk) => onNavigate(c.tab);

  return (
    <>
      {!open && (
        <button className="chat-fab" onClick={() => onOpenChange(true)} aria-label="Ask about Aditi">
          <SparkleIcon size={16} />
          <span>Ask about Aditi</span>
        </button>
      )}

      {open && (
        <section className="chat-panel" role="dialog" aria-label="Ask about Aditi">
          <header className="chat-header">
            <div>
              <div className="chat-title">
                <SparkleIcon size={14} /> ask-aditi<span className="tab-ext">.ai</span>
              </div>
              <div className="chat-mode">{modeLabel}</div>
            </div>
            <div className="chat-header-actions">
              <div className="chat-length" role="group" aria-label="Default answer length">
                <button aria-pressed={length === "short"} onClick={() => chooseLength("short")} title="Short answers first">
                  Short
                </button>
                <button aria-pressed={length === "long"} onClick={() => chooseLength("long")} title="Open detailed answers automatically">
                  Detailed
                </button>
              </div>
              <button className="chat-close" onClick={() => onOpenChange(false)} aria-label="Close chat">
                ×
              </button>
            </div>
          </header>

          {ai !== "ready" && (
            <div className="chat-ai-banner">
              {ai === "off" && (
                <>
                  <span>
                    Want written answers? Load an open-source LLM ({MODELS[tier].label}, {MODELS[tier].size}, downloaded
                    once). It runs privately in your browser.
                  </span>
                  <button className="btn btn-primary chat-ai-btn" onClick={() => enableAi()}>
                    Enable AI
                  </button>
                </>
              )}
              {ai === "loading" && (
                <div className="chat-progress">
                  <span>
                    {switched && tier === "lite"
                      ? `Your GPU ran short on memory, so switching to the lighter ${MODELS.lite.label}… `
                      : `Loading ${MODELS[tier].label}… `}
                    {Math.round(aiProgress * 100)}%
                  </span>
                  <div className="chat-progress-bar">
                    <div style={{ width: `${Math.max(aiProgress * 100, 3)}%` }} />
                  </div>
                </div>
              )}
              {ai === "warming" && (
                <div className="chat-progress">
                  <span>Preparing {MODELS[tier].label} on your GPU (first time can take a minute)…</span>
                  <div className="chat-progress-bar chat-progress-indeterminate">
                    <div />
                  </div>
                </div>
              )}
              {ai === "unsupported" && (
                <span>AI answers need WebGPU (Chrome or Edge on a desktop). Quick answers work everywhere.</span>
              )}
              {ai === "error" && (
                <>
                  <span>
                    {aiFail === "download"
                      ? "Couldn't download the AI model. Check your connection or free disk space. Quick answers still work."
                      : "AI mode can't run on this device's GPU, even with the lighter model. Quick answers still work."}
                  </span>
                  <button className="btn chat-ai-btn" onClick={() => enableAi()}>
                    Retry
                  </button>
                </>
              )}
            </div>
          )}

          <div className="chat-messages" ref={listRef}>
            {msgs.map((m) => (
              <div key={m.id} className={`chat-msg chat-${m.role}`}>
                {m.pending && !m.text ? (
                  <span className="chat-typing">
                    <i />
                    <i />
                    <i />
                  </span>
                ) : (
                  <RichText text={m.text} sources={m.sources} onCite={cite} />
                )}

                {m.expandable && !m.pending && (
                  <button className="chat-more" onClick={() => toggleDetail(m.id)} aria-expanded={!!m.expanded}>
                    {m.expanded ? "Hide details" : "Detailed answer"}
                  </button>
                )}
                {m.expanded && (
                  <div className="chat-detail">
                    {m.long ? (
                      <RichText text={m.long} sources={m.sources} onCite={cite} />
                    ) : (
                      <span className="chat-typing">
                        <i />
                        <i />
                        <i />
                      </span>
                    )}
                  </div>
                )}

                {m.actions && m.actions.length > 0 && (
                  <div className="chat-actions">
                    {m.actions.map((a) =>
                      a.kind === "download" ? (
                        <a key={a.doc + a.kind} className="chat-action chat-action-primary" href={docUrl(a.doc)} download={documents[a.doc].downloadName}>
                          <DownloadIcon size={12} />
                          {documents[a.doc].label} · {documents[a.doc].detail}
                        </a>
                      ) : (
                        <a key={a.doc + a.kind} className="chat-action" href={docUrl(a.doc)} target="_blank" rel="noreferrer">
                          <ExternalIcon size={11} />
                          View {documents[a.doc].label.toLowerCase()}
                        </a>
                      )
                    )}
                  </div>
                )}
                {m.sources && m.sources.length > 0 && !m.pending && (
                  <div className="chat-sources">
                    {m.sources.map((s, i, all) => (
                      <button key={s.id} className="chat-source" onClick={() => cite(s)} title={`${s.snippet.slice(0, 160)}…`}>
                        <span className="chat-source-n">{i + 1}</span>
                        {s.title}
                        {/* Several excerpts from one place: add their first words to tell them apart. */}
                        {all.some((o) => o !== s && o.title === s.title) && (
                          <span className="chat-source-snip">: {s.snippet.split(/\s+/).slice(0, 3).join(" ")}…</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
                {m.trace && !m.pending && (
                  <details className="chat-trace">
                    <summary>How this was answered</summary>
                    <TraceView t={m.trace} />
                  </details>
                )}
              </div>
            ))}
            {msgs.length === 1 && (
              <div className="chat-suggestions">
                {SUGGESTIONS.map((s) => (
                  <button key={s} className="chat-suggestion" onClick={() => ask(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            className="chat-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(input);
            }}
          >
            <input
              ref={inputRef}
              className="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="e.g. Has she used LangGraph?"
              aria-label="Your question"
              maxLength={300}
            />
            <button className="chat-send" type="submit" disabled={busy || !input.trim()} aria-label="Send">
              ↵
            </button>
          </form>
          <div className="chat-footnote">Answers come from Aditi's CV, with numbered sources. Your questions never leave your browser.</div>
        </section>
      )}
    </>
  );
}
