// Knowledge base for the portfolio chatbot, built from the same content the
// site renders (src/data/content.ts), so the bot never drifts from the CV.
import {
  aboutProse,
  awards,
  documents,
  focusAreas,
  industries,
  metrics,
  papers,
  profile,
  projects,
  strengths,
  techGroups,
  timeline
} from "../data/content";
import type { TabId } from "../App";

export type Chunk = {
  id: string;
  title: string; // short source label shown under answers
  tab: TabId; // page the source lives on
  text: string; // text that is embedded, searched and given to the LLM
  snippet: string; // human-readable version shown in quick answers
};

const clean = (s: string) => s.replace(/\{\{(.+?)\}\}/g, "$1");

function shortOrg(org: string) {
  return org.split("·")[0].trim();
}

export function buildChunks(): Chunk[] {
  const chunks: Chunk[] = [];
  const add = (title: string, tab: TabId, text: string, snippet?: string) =>
    chunks.push({ id: `c${chunks.length}`, title, tab, text: clean(text), snippet: clean(snippet ?? text) });

  // Profile and summary
  add(
    "Profile",
    "about",
    `${profile.name} is a ${profile.role} at EXL, based in ${profile.location}. ${profile.tagline}`
  );
  aboutProse.forEach((p) => add("About", "about", `About Aditi: ${p}`));
  add(
    "Highlights",
    "about",
    `Aditi's headline numbers: ${metrics.map((m) => `${m.num} ${m.label}`).join("; ")}.`
  );
  focusAreas.forEach((f) => add(`Focus · ${f.title}`, "about", `Aditi's focus area ${f.title}: ${f.description}`));

  // Skills: one chunk per group plus one overview chunk
  add(
    "Skills",
    "about",
    `Aditi's technical skills and tech stack. ` +
      techGroups.map((g) => `${g.label}: ${g.items.join(", ")}`).join(". ") +
      "."
  );
  techGroups.forEach((g) =>
    add("Skills", "about", `Aditi's ${g.label} skills: ${g.items.join(", ")}.`)
  );

  // Career overview, so "where has she worked" finds everything at once
  add(
    "Experience overview",
    "experience",
    "Aditi's roles and education in order, most recent first: " +
      timeline.map((t) => `${t.title} at ${t.org} (${t.date})`).join("; ") +
      "."
  );

  // Each role: a header chunk plus one chunk per bullet, each carrying its context
  for (const t of timeline) {
    const org = shortOrg(t.org);
    const head = `${t.title} at ${t.org}, ${t.date}`;
    add(`${org} · ${t.badge.label}`, "experience", `${head}. ${t.bullets.map(clean).join(" ")}`);
    if (t.bullets.length > 1) {
      // Very short bullets (e.g. course names) stay only in the role chunk above.
      t.bullets
        .filter((b) => b.length > 60)
        .forEach((b) => add(org, "experience", `At ${org} (${t.title}, ${t.date}) Aditi: ${b}`, b));
    }
    for (const s of t.sections ?? []) {
      const sec = `${org} · ${s.heading.split("—")[0].trim()}`;
      add(sec, "experience", `${s.heading} at ${org} (${s.date ?? t.date}). Aditi's work: ${s.bullets.map(clean).join(" ")}`);
      s.bullets.forEach((b) => add(sec, "experience", `${s.heading} at ${org}, Aditi: ${b}`, b));
    }
  }

  // Projects
  add("Projects", "projects", `Aditi's personal projects: ${projects.map((p) => p.name).join(", ")}.`);
  for (const p of projects) {
    add(
      `Project · ${p.name}`,
      "projects",
      `Project ${p.name} built by Aditi: ${p.description} Technologies: ${p.tags.map((t) => t.label).join(", ")}.` +
        (p.href ? ` Code: ${p.href}` : "")
    );
  }
  add("Hackathons", "projects", `Aditi's hackathon wins and awards: ${awards.join("; ")}.`);

  // Research
  add(
    "Publications",
    "research",
    `Aditi has ${papers.length} published research papers: ` +
      papers.map((p) => `"${p.title}" (${p.venue}, DOI ${p.doi})`).join("; ") +
      ". Research areas: federated learning, privacy-preserving personalization, and LLM-based code translation at Columbia's ARISE Lab."
  );
  papers.forEach((p) =>
    add("Publication", "research", `Paper by Aditi: "${p.title}", published in ${p.venue}. DOI ${p.doi}.`)
  );

  // Recruiter-oriented summaries
  add("Experience summary", "experience", experienceSummary());
  add(
    "Strengths",
    "about",
    `Why hire Aditi — her key strengths, backed by her CV: ${strengths.join(" ")}`,
    `Key strengths: ${strengths.map((x) => x.split(":")[0]).join(", ")}.`
  );
  strengths.forEach((x) => add("Strengths", "about", `Aditi's strength — ${x}`, x));
  add("Industries", "experience", `Industries and domains Aditi has worked in: ${industries.join("; ")}.`);

  // Skill -> evidence: where each listed skill actually shows up in her work
  for (const g of techGroups) {
    for (const item of g.items) {
      const ev = skillEvidence(item);
      const where = ev.length ? ` She has used it: ${ev.map((e) => `${e.where}: ${e.text}`).join(" ")}` : "";
      add(
        `Skill · ${item}`,
        ev.length ? ev[0].tab : "about",
        `Does Aditi know ${item}? Yes, ${item} is in her ${g.label} skills.${where}`,
        `${item} is in Aditi's ${g.label} skills.` + (ev.length ? ` Used at ${[...new Set(ev.map((e) => e.where))].join(", ")}.` : "")
      );
    }
  }

  // Documents
  add(
    "Resume & CV",
    "about",
    `Aditi's resume and CV can be downloaded from this site: the ${documents.resume.label} (${documents.resume.detail}, ${documents.resume.blurb}) and the ${documents.cv.label} (${documents.cv.detail}, ${documents.cv.blurb}).`
  );

  // Contact
  add(
    "Contact",
    "about",
    `Contact Aditi by email at ${profile.email} or on LinkedIn (${profile.linkedin}). GitHub: ${profile.github}. ` +
      `Google Scholar: ${profile.googleScholar}. She is based in ${profile.location}. Her CV can be downloaded from this site.`
  );

  return chunks;
}

// Text fed to the embedding model: capped so long summary chunks stay fast to embed
// (their individual bullets are separate chunks anyway).
export function embedText(c: Chunk): string {
  return `${c.title}. ${c.text}`.slice(0, 420);
}

// Fingerprint of the knowledge base, so a stale prebuilt index is detected.
export function indexHash(model: string, texts: string[]): string {
  let h = 0x811c9dc5;
  const s = model + "\n" + texts.join("\n");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

// "Aug 2026" -> months since year 0; "Present" -> now. Bare years use January.
function toMonths(s: string, now = new Date()): number {
  const t = s.trim().toLowerCase();
  if (t.startsWith("present")) return now.getFullYear() * 12 + now.getMonth();
  const m = t.match(/([a-z]{3})?[a-z]*\s*(\d{4})/);
  if (!m) return NaN;
  const mon = m[1] ? Math.max(0, MONTHS.indexOf(m[1])) : 0;
  return Number(m[2]) * 12 + mon;
}

function spanMonths(date: string): number {
  const [a, b] = date.split("–");
  const start = toMonths(a);
  const end = toMonths(b ?? a);
  return Number.isFinite(start) && Number.isFinite(end) ? Math.max(1, end - start + 1) : 0;
}

const yrs = (months: number) => {
  const y = Math.round((months / 12) * 2) / 2; // nearest half year
  return `${y % 1 === 0 ? y.toFixed(0) : y.toFixed(1)} year${y === 1 ? "" : "s"}`;
};

/** Full-time vs internship/research/teaching experience, computed from the timeline dates. */
export function experienceYears() {
  const fullTime = timeline.filter((t) => t.badge.type === "current" || t.badge.label === "Work");
  const other = timeline.filter((t) => ["Internship", "Research", "Teaching"].includes(t.badge.label));
  return {
    fullTimeMonths: fullTime.reduce((n, t) => n + spanMonths(t.date), 0),
    fullTime: fullTime.map((t) => `${t.title.split("·")[0].trim()} at ${shortOrg(t.org).replace(/\s*\(.*?\)/g, "")} (${t.date})`),
    other: other.map((t) => `${t.title} at ${shortOrg(t.org).replace(/\s*\(.*?\)/g, "").split(",")[0]} (${t.date})`)
  };
}

function experienceSummary(): string {
  const e = experienceYears();
  return (
    `How many years of experience does Aditi have? About ${yrs(e.fullTimeMonths)} of full-time software engineering: ` +
    `${e.fullTime.join("; ")}. Plus internships, research and teaching: ${e.other.join("; ")}.`
  );
}

const escapeRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Bullets and projects that mention a skill, e.g. "Kubernetes" or "FastAPI". */
function skillEvidence(item: string): { where: string; text: string; tab: TabId }[] {
  if (item.length < 2) return []; // "C" would match everything
  const names = [item, ...(item.startsWith("AWS ") ? [item.slice(4)] : [])];
  const re = new RegExp(`(^|[^A-Za-z0-9+#])(${names.map(escapeRe).join("|")})(?![A-Za-z0-9+#])`, "i");
  const out: { where: string; text: string; tab: TabId }[] = [];
  for (const t of timeline) {
    const org = shortOrg(t.org).replace(/\s*\(.*?\)/g, "").split(",")[0];
    for (const b of [...t.bullets, ...(t.sections ?? []).flatMap((x) => x.bullets)]) {
      if (re.test(clean(b))) out.push({ where: org, text: clean(b), tab: "experience" });
    }
  }
  for (const p of projects) {
    if (re.test(p.description) || p.tags.some((x) => re.test(x.label))) out.push({ where: `project ${p.name}`, text: p.description, tab: "projects" });
  }
  return out.slice(0, 3);
}

function jobs() {
  return timeline.filter((t) => t.badge.type !== "edu" || t.badge.label === "Teaching");
}

/** Every organisation Aditi has worked for, as shown on the site. */
export function employers(): string[] {
  return [...new Set(jobs().map((t) => shortOrg(t.org).replace(/\s*\(.*?\)/g, "").split(",")[0].trim()))];
}

// Compact facts always given to the LLM, so role, employer and education questions
// are answered against complete lists, not just retrieved snippets.
export function keyFacts(): string {
  const edu = timeline.filter((t) => t.badge.label === "Education");
  return [
    `Aditi's roles: ${jobs().map((t) => `${t.title} at ${shortOrg(t.org)} (${t.date})`).join("; ")}.`,
    `Aditi's education: ${edu.map((t) => `${t.title}, ${t.org} (${t.date})`).join("; ")}.`
  ].join("\n");
}
