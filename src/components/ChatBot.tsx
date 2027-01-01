import { useCallback, useEffect, useRef, useState } from "react";
import type { MLCEngineInterface } from "@mlc-ai/web-llm";
import type { TabId } from "../App";
import { docUrl, documents, profile } from "../data/content";
import type { Chunk } from "../chat/knowledge";
import { Retriever, tokenize, type Hit } from "../chat/retrieval";
import {
  generateAnswer,
  groundingHits,
  isDownloadError,
  loadLLM,
  MODELS,
  preferLite,
  probeGPU,
  resetLLM,
  warmUp,
  type ChatTurn,
  type Tier
} from "../chat/llm";
import { answerIntent, type DocAction } from "../chat/intents";
import { DownloadIcon, ExternalIcon, SparkleIcon } from "./icons";

type Msg = { role: "user" | "assistant"; text: string; sources?: Chunk[]; actions?: DocAction[]; pending?: boolean };
type AiState = "off" | "unsupported" | "loading" | "warming" | "ready" | "error";

// Questions recruiters and hiring managers typically open with.
const SUGGESTIONS = [
  "Give me a 30-second summary",
  "How many years of experience?",
  "What AI work has she shipped?",
  "Has she used AWS in production?",
  "Why should we hire her?",
  "Download her resume"
];

const AI_PREF_KEY = "ask-aditi.ai";

let retriever: Retriever | null = null;
const getRetriever = () => (retriever ??= new Retriever());

// The site avoids em dashes; keep model output consistent with that.
const noEmDash = (s: string) => s.replace(/\s*—\s*/g, ", ");

// Small models often answer in a few words ("Yes, she has used Rust."): add the CV
// lines behind the answer so a short reply still shows specifics.
const DENIAL = /\b(doesn'?t|does not|isn'?t|is not|not|no)\b[^.]{0,40}\b(mention|mentioned|cover|covered|list|listed|include|included|information|indicate|specify|specified)\b/i;

// Words too general to prove anything ("experience" appears everywhere).
const VAGUE = new Set(["experience", "work", "worked", "working", "use", "used", "using", "know", "skill", "build", "built", "done", "ever", "familiar", "background", "job", "role", "project"]);

/** Whether a specific term from the question appears word for word in the excerpts shown. */
function namedInEvidence(question: string, hits: Hit[], r: Retriever): boolean {
  const terms = r.knownTerms(question).filter((t) => !VAGUE.has(t));
  if (!terms.length) return false;
  return groundingHits(hits).some((h) => {
    const toks = new Set(tokenize(`${h.chunk.title} ${h.chunk.text}`));
    return terms.some((t) => toks.has(t));
  });
}

// Verb forms ("created", "written", "improving") aren't evidence of anything missing from
// the CV; a missing noun such as "git" or "langchain" is.
const isThing = (t: string) => !/(ed|ing|en)$/.test(t);

function withEvidence(answer: string, hits: Hit[]): string {
  if (!answer || answer.length >= 90) return answer;
  // Up to two lines; when a role summary repeats a bullet, keep the shorter, specific one.
  const picked: Hit[] = [];
  for (const h of groundingHits(hits)) {
    const i = picked.findIndex((p) => h.chunk.snippet.includes(p.chunk.snippet) || p.chunk.snippet.includes(h.chunk.snippet));
    if (i < 0) picked.push(h);
    else if (h.chunk.snippet.length < picked[i].chunk.snippet.length) picked[i] = h;
  }
  const lines = picked.slice(0, 2).map((h) => `- ${h.chunk.snippet} **(${h.chunk.title})**`);
  return lines.length ? [answer, "From her CV:", ...lines].join("\n") : answer;
}

function notInCv(terms: string[]): string {
  const what = terms.length ? terms.map((t) => `"${t}"`).join(", ") : "that";
  return `Aditi's CV doesn't mention ${what}. Try asking about her skills, roles, projects, research or education, or email her at ${profile.email}.`;
}

// Answer built from retrieved CV snippets alone, used when the LLM is off.
function quickAnswer(question: string, hits: Hit[], r: Retriever): string {
  const content = tokenize(question);
  const unknown = r.unknownTerms(question);
  const weak = hits.length === 0 || (hits.every((h) => h.bm25 === 0) && (hits[0]?.cosine ?? 0) < 0.72);
  if (weak || (content.length > 0 && unknown.length === content.length && (hits[0]?.cosine ?? 0) < 0.78)) {
    return notInCv(unknown);
  }
  const grounded = groundingHits(hits);
  const lines = grounded.map((h) => `- ${h.chunk.snippet} **(${h.chunk.title})**`);
  const yesNo = /^(has|have|did|does|do|is|was|can|any)\b/i.test(question.trim());
  // A skill named in the question that is on her CV is a confident "yes".
  const skillHit = grounded[0]?.chunk.title.startsWith("Skill · ") && grounded[0].bm25 > 0;
  // ...and so is a specific term from the question that appears word for word in the CV.
  const exact = skillHit || r.mentions(question).length > 0;
  const intro = yesNo
    ? exact
      ? "Yes. Here's where it shows up in Aditi's CV:"
      : "Here's the closest match in Aditi's CV:"
    : "Here's what Aditi's CV says:";
  return [intro, ...lines].join("\n");
}

// Minimal renderer for the answers: "- " bullets and **bold**.
function RichText({ text }: { text: string }) {
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
      p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : p
    );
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

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate: (tab: TabId) => void;
  /** A question sent from an "Ask" button on a card; `n` changes on every click. */
  prompt?: { text: string; n: number } | null;
};

type NetInfo = { saveData?: boolean; effectiveType?: string };

// Phones and data-saver or slow connections skip the ~35 MB semantic search model:
// keyword search alone gets 39/40 of the recruiter eval questions right.
function dataSaver(): boolean {
  const c = (navigator as unknown as { connection?: NetInfo }).connection;
  return !!c?.saveData || /2g|3g/.test(c?.effectiveType ?? "") || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
}

export default function ChatBot({ open, onOpenChange, onNavigate, prompt }: Props) {
  const [lite] = useState(dataSaver);
  const [msgs, setMsgs] = useState<Msg[]>([
    {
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

  async function ask(question: string) {
    question = question.trim();
    if (!question) return;
    if (busy) {
      setInput(question); // still answering: leave it ready to send
      return;
    }
    setInput("");
    setBusy(true);

    const history: ChatTurn[] = msgs
      .slice(1)
      .filter((m) => !m.pending)
      .map((m) => ({ role: m.role, content: m.text }));
    setMsgs((m) => [...m, { role: "user", text: question }, { role: "assistant", text: "", pending: true }]);

    const update = (patch: Partial<Msg>) =>
      setMsgs((m) => [...m.slice(0, -1), { ...m[m.length - 1], ...patch }]);

    try {
      const r = getRetriever();
      const lastUser = [...history].reverse().find((h) => h.role === "user")?.content;
      // Follow-ups with nothing CV-specific of their own ("what about there?") borrow the previous question.
      const query = lastUser && r.knownTerms(question).length === 0 ? `${lastUser} ${question}` : question;
      // Screening questions (visa, salary, availability, years, documents, contact...) and
      // unknown employers get deterministic answers: never left to a model to guess.
      const intent = answerIntent(question);
      if (intent) {
        update({ text: intent.text, actions: intent.actions, pending: false });
        return;
      }

      const hits = await r.search(query, 6);
      const sources = groundingHits(hits).map((h) => h.chunk);

      // Nothing in the question appears anywhere in the CV: answer directly instead of letting a model guess.
      const content = tokenize(question);
      const unknown = r.unknownTerms(question);
      if (content.length > 0 && unknown.length === content.length && (hits[0]?.cosine ?? 0) < 0.78) {
        update({ text: notInCv(unknown), pending: false });
      } else if (ai === "ready" && llmRef.current) {
        try {
          let text = "";
          for await (const delta of generateAnswer(llmRef.current, question, hits, history, r.mentions(question))) {
            text += delta;
            update({ text: noEmDash(text) });
          }
          const answer = noEmDash(text.trim());
          // Small models sometimes deny what the excerpts show ("her CV doesn't mention Rust").
          // When a specific term from the question is in the excerpts word for word, trust the CV.
          const contradicts = DENIAL.test(answer) && namedInEvidence(question, hits, r);
          // ...and sometimes say "Yes" to a tool or topic that appears nowhere in the CV (Git, Agile).
          const unsupportedYes = /^yes\b/i.test(answer) && unknown.some(isThing);
          update({
            text: !answer || contradicts || unsupportedYes ? quickAnswer(question, hits, r) : withEvidence(answer, hits),
            sources,
            pending: false
          });
        } catch (err) {
          // Usually the GPU ran out of memory ("device lost"): answer this one from the CV
          // directly, and reload with the lighter model if we weren't already on it.
          console.error(err);
          resetLLM();
          llmRef.current = null;
          update({ text: quickAnswer(question, hits, r), sources, pending: false });
          if (tier === "full") {
            preferLite();
            setSwitched(true);
            void enableAi("lite");
          } else {
            setAiFail("gpu");
            setAi("error");
          }
        }
      } else {
        update({ text: quickAnswer(question, hits, r), sources, pending: false });
      }
    } catch (err) {
      console.error(err);
      update({ text: "Something went wrong answering that. Please try again.", pending: false });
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
            <button className="chat-close" onClick={() => onOpenChange(false)} aria-label="Close chat">
              ×
            </button>
          </header>

          {ai !== "ready" && (
            <div className="chat-ai-banner">
              {ai === "off" && (
                <>
                  <span>
                    Want full-sentence answers? Load an open-source LLM ({MODELS[tier].label}, {MODELS[tier].size},
                    downloaded once). It runs privately in your browser.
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
            {msgs.map((m, i) => (
              <div key={i} className={`chat-msg chat-${m.role}`}>
                {m.pending && !m.text ? (
                  <span className="chat-typing">
                    <i />
                    <i />
                    <i />
                  </span>
                ) : (
                  <RichText text={m.text} />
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
                {m.sources && m.sources.length > 0 && (
                  <div className="chat-sources">
                    {[...new Map(m.sources.map((s) => [s.title, s])).values()].map((s) => (
                      <button key={s.id} className="chat-source" onClick={() => onNavigate(s.tab)} title={`Open ${s.tab}`}>
                        {s.title}
                      </button>
                    ))}
                  </div>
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
          <div className="chat-footnote">Answers come from Aditi's CV and may be imperfect. Your questions never leave your browser.</div>
        </section>
      )}
    </>
  );
}
