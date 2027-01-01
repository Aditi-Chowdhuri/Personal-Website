// Deterministic answers for the questions recruiters ask most, and for the ones a
// small LLM would be tempted to make up (visa status, salary, availability...).
// These run before retrieval and the LLM, in both quick and AI mode.
import { documents, profile, strengths, type DocKey } from "../data/content";
import { employers, experienceYears } from "./knowledge";

export type DocAction = { doc: DocKey; kind: "download" | "view" };
export type IntentAnswer = { intent: string; text: string; actions?: DocAction[] };

const contactLine = `You can reach her at ${profile.email} or on LinkedIn (linkedin.com/in/aditi-chowdhuri).`;
const bothDocs: DocAction[] = [
  { doc: "resume", kind: "download" },
  { doc: "cv", kind: "download" }
];

const yrs = (months: number) => {
  const y = Math.round((months / 12) * 2) / 2;
  return `${y % 1 === 0 ? y.toFixed(0) : y.toFixed(1)} years`;
};

const ORG_ALIASES: Record<string, string> = {
  bofa: "bank of america",
  boa: "bank of america",
  tcs: "tata",
  exlservice: "exl",
  "exl service": "exl"
};

// "Has she worked at X?" is answered from the employer list itself, never guessed.
function employerAnswer(q: string): IntentAnswer | null {
  const m = q.match(/\b(?:work(?:ed|s|ing)?|intern(?:ed)?|employed|job)\s+(?:at|for)\s+([^?.!,]{2,40})/i);
  if (!m) return null;
  const org = m[1].replace(/\b(before|ever|previously|in the past|yet|now|currently)\b/gi, "").trim().toLowerCase();
  if (!org || /^(a|an|the|any|some|big|large|small|startups?|companies|banks?)\b/.test(org)) return null;
  const key = ORG_ALIASES[org] ?? org;
  const list = employers();
  if (list.some((e) => e.toLowerCase().includes(key) || key.includes(e.toLowerCase().split(" ")[0]))) return null;
  const names = list.map((e) => (e.startsWith("Columbia") ? `${e} (teaching)` : e));
  return {
    intent: "employer",
    text: `Aditi's CV doesn't list ${m[1].trim()} as an employer. She has worked at ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}.`
  };
}

type Rule = { intent: string; test: RegExp | ((q: string) => boolean); answer: (q: string) => IntentAnswer };

const RULES: Rule[] = [
  {
    intent: "visa",
    test: /\b(visa|sponsor\w*|work authori[sz]\w*|authori[sz]ed to work|h-?1b|\bopt\b|stem opt|green card|citizen\w*|work permit|eligib\w* to work|legally work)\b/i,
    answer: () => ({
      intent: "visa",
      text: `Aditi's CV doesn't state her work authorization or sponsorship needs, so I won't guess. Please ask her directly. ${contactLine}`
    })
  },
  {
    intent: "salary",
    test: /\b(salary|salaries|compensation|pay range|hourly rate|day rate|ctc|expected comp\w*|how much does she (make|earn|want|charge)|what does she (make|earn))\b/i,
    answer: () => ({
      intent: "salary",
      text: `Compensation expectations aren't on her CV. That's best discussed with Aditi directly. ${contactLine}`
    })
  },
  {
    intent: "availability",
    test: /\b(is she available|her availability|availability|notice period|start date|when can she (start|join)|open to (work|new|opportunit\w*|roles?|offers?)|looking for (a )?(new )?(job|role|position|opportunit\w*)|job search\w*|actively (looking|searching)|open to hire|hireable)\b/i,
    answer: () => ({
      intent: "availability",
      text:
        `Aditi currently works at EXL as a ${profile.role} (since Aug 2026). Her CV doesn't say whether she's looking, ` +
        `her notice period or a start date, so please ask her. ${contactLine}`,
      actions: bothDocs
    })
  },
  {
    intent: "relocation",
    test: /\b(relocat\w*|remote(ly)?|hybrid|on-?site|in[- ]office|willing to move|work from home|wfh|time ?zone)\b/i,
    answer: () => ({
      intent: "relocation",
      text:
        `Aditi is based in ${profile.location}, and her current role with EXL is listed in New Jersey. ` +
        `Her CV doesn't state remote, hybrid or relocation preferences. ${contactLine}`
    })
  },
  {
    intent: "years",
    test: /\b(how (many|much)|number of)\b.*\b(years?|yrs?|experience)\b|\byoe\b|\byears? of (experience|exp)\b|\bhow long has she (been )?(work|cod|program|engineer)\w*|\bhow experienced\b|\bseniority\b|\b(junior|senior|mid-?level)\b/i,
    answer: () => {
      const e = experienceYears();
      return {
        intent: "years",
        text:
          `About ${yrs(e.fullTimeMonths)} of full-time software engineering:\n` +
          e.fullTime.map((x) => `- ${x}`).join("\n") +
          `\nPlus internships, research and teaching:\n` +
          e.other.map((x) => `- ${x}`).join("\n")
      };
    }
  },
  {
    intent: "documents",
    // Only when asking for the document itself, not "does her resume mention X?"
    test: (q) =>
      /\b(resume|résumé|cv|curriculum vitae)\b/i.test(q) &&
      (/\b(download|get|send|share|copy|view|see|open|link|pdf|have|where|attach|latest|version|one.?page|full|can i|could i|do you)\b/i.test(q) ||
        q.split(/\s+/).length <= 4),
    answer: (q) => {
      const wantsCv = /\b(cv|curriculum vitae|full|detailed|long)\b/i.test(q) && !/\bresume|résumé\b/i.test(q);
      const order: DocKey[] = wantsCv ? ["cv", "resume"] : ["resume", "cv"];
      return {
        intent: "documents",
        text:
          `Here are both versions:\n` +
          order.map((k) => `- **${documents[k].label}** (${documents[k].detail}): ${documents[k].blurb}`).join("\n"),
        actions: order.flatMap((k) => [
          { doc: k, kind: "download" as const },
          { doc: k, kind: "view" as const }
        ])
      };
    }
  },
  {
    intent: "contact",
    test: /\b(contact|reach (out|her)|get in touch|her (email|e-mail|phone|number|linkedin)|email address|phone number|how (do|can|could) i (email|call|message|connect|reach)|call her|connect with her|message her|schedule (a|an) (call|interview|chat))\b/i,
    answer: () => ({
      intent: "contact",
      text:
        `- **Email:** ${profile.email}\n- **Phone:** ${profile.phone}\n- **LinkedIn:** linkedin.com/in/aditi-chowdhuri\n` +
        `- **GitHub:** github.com/Aditi-Chowdhuri\nShe's based in ${profile.location}.`,
      actions: [{ doc: "resume", kind: "download" }]
    })
  },
  {
    intent: "management",
    test: /\b(manag\w* (a |an |the )?(team|people|engineers|developers|reports|staff|group)|people manag\w*|engineering manag\w*|direct reports|team lead\w*|tech(nical)? lead\w*|lead(ing)? (a |the )?team|led (a |the )?team|supervis\w*|head(ed)? (a |the )?team)\b/i,
    answer: () => ({
      intent: "management",
      text:
        `Her CV doesn't list a people-management or team-lead title. What it does show is ownership and mentoring:\n` +
        `- ${strengths[0]}\n` +
        `- Teaching Assistant at Columbia for five terms, supporting 100+ students in databases, NLP, networks and Python courses.`
    })
  },
  {
    intent: "strengths",
    test: /\bwhy (should|would|do|must) (we|i|you|they|someone|anyone) hire\b|\bwhy hire\b|\bwhat makes (her|aditi) (stand out|special|unique|a (good|great|strong))|\b(her|aditi'?s?) (biggest|key|main|top|greatest) strengths?\b|\bwhat are (her|aditi'?s?) strengths\b|\bselling points?\b/i,
    answer: () => ({
      intent: "strengths",
      text:
        `Her strengths, each backed by her CV:\n` +
        strengths.map((x) => {
          const i = x.indexOf(":");
          return i > 0 ? `- **${x.slice(0, i)}:**${x.slice(i + 1)}` : `- ${x}`;
        }).join("\n"),
      actions: [{ doc: "resume", kind: "download" }]
    })
  },
  {
    intent: "summary",
    test: /^(who is (she|aditi)|who's (she|aditi)|tell me (more )?about (her|aditi)( chowdhuri)?\W*$|summari[sz]e (her|aditi)|introduce (her|aditi)|give me (a|an|the)? ?(quick |short |brief )?(summary|overview|intro|pitch|rundown)|(quick |short |brief )?(summary|overview)\W*$|elevator pitch|(quick|short|brief) (intro|summary|overview)|30.?second|what does she do\W*$|what should i know about (her|aditi))/i,
    answer: () => ({
      intent: "summary",
      text:
        `${profile.tagline}\n\nHighlights:\n` +
        strengths.slice(0, 4).map((x) => `- ${x}`).join("\n") +
        `\n\nShe holds an M.S. in Computer Science from Columbia (GPA 3.89).`,
      actions: bothDocs
    })
  }
];

export function answerIntent(question: string): IntentAnswer | null {
  const q = question.trim();
  const emp = employerAnswer(q);
  if (emp) return emp;
  for (const r of RULES) {
    const hit = typeof r.test === "function" ? r.test(q) : r.test.test(q);
    if (hit) return r.answer(q);
  }
  return null;
}
