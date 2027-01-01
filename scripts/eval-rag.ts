// Recruiter-question evaluation for the ask-aditi chatbot.
// Runs the exact browser ranking code (HybridSearch + intents) in Node with the same
// embedding model, and reports intent accuracy, hit@4 and MRR for retrieval.
//
//   npm run eval:rag
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";
import { EMBED_DTYPE, EMBED_MODEL, INDEX_FILE } from "../src/chat/config";
import { answerIntent } from "../src/chat/intents";
import { buildChunks, embedText, indexHash } from "../src/chat/knowledge";
import { HybridSearch, tokenize } from "../src/chat/retrieval";
import { projectQuestion, roleQuestion } from "../src/chat/prompts";
import { projects, timeline } from "../src/data/content";

type Case =
  | { q: string; intent: string } // must be answered by this deterministic intent
  | { q: string; expect: RegExp } // a top-4 chunk title must match
  | { q: string; notInCv: true }; // must be recognised as not in the CV

const CASES: Case[] = [
  // Screening questions an LLM must not guess
  { q: "Give me a quick summary of Aditi", intent: "summary" },
  { q: "Tell me about her", intent: "summary" },
  { q: "How many years of experience does she have?", intent: "years" },
  { q: "Is she a senior engineer?", intent: "years" },
  { q: "Is she authorized to work in the US?", intent: "visa" },
  { q: "Does she need visa sponsorship?", intent: "visa" },
  { q: "What are her salary expectations?", intent: "salary" },
  { q: "Is she open to new opportunities?", intent: "availability" },
  { q: "When can she start?", intent: "availability" },
  { q: "Is she open to relocation or remote work?", intent: "relocation" },
  { q: "Can I download her resume?", intent: "documents" },
  { q: "Send me the full CV", intent: "documents" },
  { q: "How do I contact her?", intent: "contact" },
  { q: "Has she worked at Google?", intent: "employer" },
  { q: "Did she work for Amazon?", intent: "employer" },

  // Skills and tech
  { q: "What are her strongest skills?", expect: /^(Strengths|Skills)/ },
  { q: "Has she used AWS in production?", expect: /^(Skill · AWS|EXL)/ },
  { q: "Does she have Python experience?", expect: /^Skill · Python/ },
  { q: "Does she know React?", expect: /^Skill · React/ },
  { q: "Has she used Kubernetes?", expect: /^Skill · Kubernetes/ },
  { q: "Any Docker experience?", expect: /^Skill · Docker/ },
  { q: "Has she worked with Java?", expect: /^(Skill · Java$|Tata)/ },
  { q: "Has she worked with SQL databases?", expect: /^(Skill · (SQL|PostgreSQL)|Focus · Data)/ },
  { q: "Does she have CI/CD experience?", expect: /^(Skill · Jenkins|EXL .*FNOL)/ },
  { q: "Has she used TypeScript?", expect: /^Skill · TypeScript/ },
  { q: "Does she have Neptune experience?", expect: /^Skill · AWS Neptune/ },
  { q: "Any DynamoDB experience?", expect: /^(Skill · AWS DynamoDB|EXL)/ },
  { q: "Does she know FastAPI?", expect: /^(Skill · FastAPI|Project · Foodgasm)/ },

  // AI / ML
  { q: "Has she built AI agents?", expect: /^(Skill · (LLM Agents|LangGraph)|EXL .*FNOL|Strengths)/ },
  { q: "Has she worked with RAG or retrieval systems?", expect: /^(Project · Ask-Aditi|EXL .*Risk Intake)/ },
  { q: "Does she have machine learning experience?", expect: /^(Project · Deepfake|Publication|Focus · AI)/ },
  { q: "What generative AI work has she shipped?", expect: /^(EXL|Strengths|Focus · AI|Skill · (LangGraph|LLM Agents|Claude))/ },

  // Experience and impact
  { q: "What is her current role?", expect: /^(EXL|Profile|Experience overview)/ },
  { q: "What did she do at Bank of America?", expect: /^Bank of America/ },
  { q: "Has she done system design or distributed systems work?", expect: /^(EXL|Strengths)/ },
  { q: "Has she worked on performance optimization?", expect: /^(EXL .*Risk Intake|Strengths)/ },
  { q: "What industries has she worked in?", expect: /^Industries/ },
  { q: "Has she worked in finance or banking?", expect: /^(Bank of America|Industries)/ },
  { q: "Does she have leadership experience?", expect: /^(Strengths|Columbia University, Dept|EXL)/ },
  { q: "Has she mentored anyone?", expect: /^Columbia University, Dept/ },
  { q: "Security or compliance experience?", expect: /^(EXL .*FNOL|Strengths)/ },
  { q: "Why should we hire her?", intent: "strengths" },
  { q: "What makes her stand out?", intent: "strengths" },
  { q: "Has she managed a team of engineers?", intent: "management" },
  { q: "Was she a tech lead?", intent: "management" },
  { q: "What is her biggest achievement?", expect: /^(Strengths|Highlights|EXL)/ },

  // Education, research, projects
  { q: "What is her education?", expect: /Education$/ },
  { q: "What was her GPA?", expect: /Education$/ },
  { q: "Has she published any research?", expect: /^Publication/ },
  { q: "What projects has she built?", expect: /^Project/ },
  { q: "Has she won any hackathons?", expect: /^Hackathons/ },

  // Held-out paraphrases (added after tuning, to catch overfitting)
  { q: "Is she familiar with cloud platforms?", expect: /^(Skill · (AWS|GCP)|Focus · Cloud|Strengths)/ },
  { q: "Tell me about her work at EXL", expect: /^EXL/ },
  { q: "Experience with microservices?", expect: /^Tata/ },
  { q: "What front-end frameworks does she know?", expect: /^(Skills|Skill · (React|Angular|Next\.js)|Focus · Full-Stack)/ },
  { q: "Does she have a master's degree?", expect: /^Columbia University · Education/ },
  { q: "Is she good with databases?", expect: /^(Focus · Data|Skill · (PostgreSQL|MongoDB|SQL|DynamoDB))/ },
  { q: "What's her LinkedIn?", intent: "contact" },
  { q: "What was her role at Okada?", expect: /^Okada/ },
  { q: "Can she lead a project end to end?", expect: /^(Strengths|EXL)/ },
  { q: "Has she used GraphQL?", notInCv: true },

  // Not in the CV
  { q: "Does she know Haskell?", notInCv: true },
  { q: "Has she used Elixir?", notInCv: true }
];

// Every "Ask" button on a role or project card must retrieve that card.
const escapeRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
CASES.push(
  ...timeline.map((t) => ({ q: roleQuestion(t), expect: new RegExp(`^${escapeRe(t.org.split(" · ")[0])}( ·|$)`) })),
  ...projects.map((p) => ({ q: projectQuestion(p), expect: new RegExp(`^Project · ${escapeRe(p.name)}$`) }))
);

async function loadVectors(search: HybridSearch, fx: FeatureExtractionPipeline) {
  const texts = search.chunks.map(embedText);
  try {
    const idx = JSON.parse(readFileSync(fileURLToPath(new URL(`../public/${INDEX_FILE}`, import.meta.url)), "utf8"));
    if (idx.hash === indexHash(EMBED_MODEL, texts)) {
      const flat = new Float32Array(Buffer.from(idx.vectors, "base64").buffer.slice(0));
      search.vectors = Array.from({ length: idx.count }, (_, i) => flat.subarray(i * idx.dim, (i + 1) * idx.dim));
      return "prebuilt index";
    }
  } catch {
    /* fall through */
  }
  const out: Float32Array[] = [];
  for (let i = 0; i < texts.length; i += 8) {
    const t = await fx(texts.slice(i, i + 8), { pooling: "cls", normalize: true });
    const dim = t.dims[t.dims.length - 1];
    const d = t.data as Float32Array;
    for (let j = 0; j < d.length; j += dim) out.push(d.slice(j, j + dim));
  }
  search.vectors = out;
  return "embedded now (index is stale: run npm run index)";
}

async function main() {
  const search = new HybridSearch(buildChunks());
  const fx = (await pipeline("feature-extraction", EMBED_MODEL, { dtype: EMBED_DTYPE })) as FeatureExtractionPipeline;
  const source = await loadVectors(search, fx);
  console.log(`${search.chunks.length} chunks, vectors: ${source}\n`);

  let intentOk = 0, intentN = 0, hit = 0, retN = 0, rr = 0, nicOk = 0, nicN = 0;
  const fails: string[] = [];

  for (const c of CASES) {
    const intent = answerIntent(c.q);
    if ("intent" in c) {
      intentN++;
      if (intent?.intent === c.intent) intentOk++;
      else fails.push(`INTENT  "${c.q}" -> ${intent?.intent ?? "none"} (want ${c.intent})`);
      continue;
    }
    if (intent) {
      fails.push(`LEAK    "${c.q}" was caught by intent "${intent.intent}"`);
      if ("expect" in c) retN++;
      else nicN++;
      continue;
    }
    if ("notInCv" in c) {
      nicN++;
      const content = tokenize(c.q);
      if (content.length && search.unknownTerms(c.q).length === content.length) nicOk++;
      else fails.push(`NOT-IN  "${c.q}" -> known terms ${search.knownTerms(c.q).join(", ")}`);
      continue;
    }
    retN++;
    const t = await fx([HybridSearch.queryText(c.q)], { pooling: "cls", normalize: true });
    const hits = search.rank(c.q, process.env.KEYWORD_ONLY ? null : (t.data as Float32Array).slice(), 6);
    const pos = hits.slice(0, 4).findIndex((h) => c.expect.test(h.chunk.title));
    if (pos >= 0) {
      hit++;
      rr += 1 / (pos + 1);
    } else {
      fails.push(`MISS    "${c.q}" -> ${hits.slice(0, 4).map((h) => h.chunk.title).join(" | ")}`);
    }
  }

  const pct = (a: number, b: number) => `${a}/${b} (${b ? Math.round((100 * a) / b) : 0}%)`;
  console.log(`Intent routing : ${pct(intentOk, intentN)}`);
  console.log(`Retrieval hit@4: ${pct(hit, retN)}   MRR: ${(retN ? rr / retN : 0).toFixed(2)}`);
  console.log(`Not-in-CV      : ${pct(nicOk, nicN)}`);
  if (fails.length) {
    console.log(`\nFailures:\n  ${fails.join("\n  ")}`);
    process.exitCode = 1; // fails the deploy in CI
  } else console.log("\nAll cases passed.");
}

main();
