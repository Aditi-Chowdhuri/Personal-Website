import { useEffect, useRef, useState } from "react";
import { docUrl, downloadDoc, documents, papers, profile, type DocKey } from "../data/content";

type TermLine = { text: string; cls: string };

const PROMPT_HOST = "aditi@portfolio:~$";

function buildCommands(print: (text: string, cls?: string) => void) {
  const blank = () => print("", "blank");

  const cmdHelp = () => {
    blank();
    print("Available commands:", "teal");
    blank();
    const cmds: [string, string][] = [
      ["whoami", "who is this person"],
      ["cat about.txt", "read the about section"],
      ["cat experience.txt", "read full experience"],
      ["ls projects/", "list projects"],
      ["skills", "print tech stack"],
      ["papers", "list publications"],
      ["social", "show links"],
      ["open resume | open cv", "view the 1-page resume or full CV"],
      ["download resume | cv", "download the resume or full CV"],
      ["clear", "clear the terminal"],
      ["echo <text>", "echo text back"]
    ];
    cmds.forEach(([name, desc]) => print(`  ${name.padEnd(24)}${desc}`, "out"));
  };

  const cmdWhoami = () => {
    blank();
    print("Aditi Chowdhuri", "fn");
    print("Forward Deployment Consultant · Software Engineer, AI Platforms @ EXL · New York, NY", "out");
    print("Columbia MS CS · Ex-Bank of America · VIT Vellore", "dim");
  };

  const cmdAbout = () => {
    blank();
    print("# about.txt", "accent");
    blank();
    print("Forward Deployment Consultant and Software Engineer (AI Platforms) at", "out");
    print("EXL — building AI-driven insurance intake platforms end to end.", "out");
    blank();
    print("Columbia CS master's grad and full-stack engineer. At EXL I own features", "out");
    print("across LangGraph agents, a Neptune knowledge graph with plain-English Q&A,", "out");
    print("AWS infrastructure, Jenkins CI/CD and data governance. Previously built", "out");
    print("a broker-automation platform at Okada & Company, enterprise software at", "out");
    print("Bank of America, and LLM-based code translation research at Columbia's", "out");
    print("ARISE Lab.", "out");
    blank();
    print("Let's talk React, LLM pipelines, or why the demo always breaks five", "dim");
    print("minutes before the meeting.", "dim");
  };

  const cmdExperience = () => {
    blank();
    const entries = [
      { tag: "[current]", date: "Aug 2026 – Present", role: "Forward Deployment Consultant · Software Engineer, AI Platforms", org: "EXL" },
      { tag: "[intern]", date: "Sep 2025 – Dec 2025", role: "Software Engineer Intern", org: "Okada & Company" },
      { tag: "[intern]", date: "Jun 2025 – Dec 2025", role: "Front-End Developer Intern", org: "Remod (Columbia Build Lab)" },
      { tag: "[teaching]", date: "Sep 2024 – May 2026", role: "Teaching Assistant II", org: "Columbia University" },
      { tag: "[research]", date: "Sep 2024 – Dec 2024", role: "Research Intern", org: "ARISE Lab, Columbia" },
      { tag: "[edu]", date: "Aug 2024 – Dec 2025", role: "MS Computer Science", org: "Columbia University" },
      { tag: "[work]", date: "Jun 2022 – Jul 2024", role: "Software Engineer", org: "Bank of America" },
      { tag: "[intern]", date: "Jul 2021 – Oct 2021", role: "Software Developer Intern", org: "Tata Consultancy Services" },
      { tag: "[intern]", date: "Aug 2020 – Dec 2020", role: "Web Developer Intern", org: "Trikon Technologies" },
      { tag: "[edu]", date: "2018 – 2022", role: "B.Tech CSE", org: "VIT Vellore" }
    ];
    entries.forEach((e) => print(`${e.tag.padEnd(12)} ${e.date.padEnd(24)} ${e.role} @ ${e.org}`, "out"));
  };

  const cmdProjects = () => {
    blank();
    print("projects/", "fn");
    const items = [
      "foodgasm/             [Phi 3.5 Vision · recipe generator]",
      "deepfake-detection/   [Vision Transformers · forgery detection]",
      "tutor-ai/             [PoseNet · posture correction]",
      "babyshield/           [IoT · infant monitoring]",
      "visual-hertz/         [Speech-to-Text · accessibility]",
      "covid19-tracker/      [React · Firebase]"
    ];
    items.forEach((p) => print(`  ${p}`, "out"));
  };

  const cmdSkills = () => {
    blank();
    print("languages   Python · TypeScript · JavaScript · Java · C · C++ · C#", "kw");
    print("front-end   React · Next.js · Angular · RTK Query · TailwindCSS · D3.js", "accent");
    print("back-end    FastAPI · SQLAlchemy · Node.js · Flask · .NET · Express · Firebase", "teal");
    print("ai/data     LangGraph · LLM Agents · Claude · AWS Bedrock · Neptune · openCypher", "kw");
    print("data/cloud  PostgreSQL · MongoDB · AWS · DynamoDB · SQS · GCP · Docker · Kubernetes · Jenkins", "fn");
  };

  const cmdPapers = () => {
    blank();
    papers.forEach((p) => {
      print(p.title, "fn");
      print(`  ${p.venue}`, "dim");
      print(`  doi:${p.doi}`, "teal");
    });
  };

  const cmdSocial = () => {
    blank();
    print("GitHub         github.com/Aditi-Chowdhuri", "out");
    print("LinkedIn       linkedin.com/in/aditi-chowdhuri", "out");
    print("Google Scholar scholar.google.com/citations?user=IFqewkgAAAAJ", "out");
    print(`Email          ${profile.email}`, "out");
  };

  const cmdOpen = (k: DocKey) => () => {
    print(`Opening ${k}.pdf (${documents[k].detail})...`, "teal");
    setTimeout(() => window.open(docUrl(k), "_blank"), 400);
  };

  const cmdDownload = (k: DocKey) => () => {
    print(`Downloading ${documents[k].downloadName} (${documents[k].detail})...`, "teal");
    setTimeout(() => downloadDoc(k), 300);
  };

  return {
    help: cmdHelp,
    whoami: cmdWhoami,
    "cat about.txt": cmdAbout,
    "cat experience.txt": cmdExperience,
    "ls projects/": cmdProjects,
    "ls projects": cmdProjects,
    skills: cmdSkills,
    papers: cmdPapers,
    social: cmdSocial,
    "open resume": cmdOpen("resume"),
    "./open-resume": cmdOpen("resume"),
    "open cv": cmdOpen("cv"),
    "download resume": cmdDownload("resume"),
    "download cv": cmdDownload("cv")
  } as Record<string, () => void>;
}

export default function Terminal({ active }: { active: boolean }) {
  const [lines, setLines] = useState<TermLine[]>([]);
  const [value, setValue] = useState("");
  const historyRef = useRef<string[]>([]);
  const historyIdxRef = useRef(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const outputRef = useRef<HTMLDivElement>(null);
  const booted = useRef(false);

  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    const boot: TermLine[] = [
      { text: "aditi-portfolio v2.0 — shell ready", cls: "teal" },
      { text: "Type 'help' for available commands.", cls: "dim" }
    ];
    boot.forEach((l, i) => setTimeout(() => setLines((prev) => [...prev, l]), i * 120));
  }, []);

  useEffect(() => {
    if (active) setTimeout(() => inputRef.current?.focus(), 50);
  }, [active]);

  useEffect(() => {
    const el = outputRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  function run(raw: string) {
    const cmd = raw.trim();
    if (!cmd) return;

    historyRef.current.unshift(cmd);
    historyIdxRef.current = -1;

    const pending: TermLine[] = [{ text: cmd, cls: "cmd" }];
    const print = (text: string, cls = "out") => pending.push({ text, cls });
    const commands = buildCommands(print);
    const lower = cmd.toLowerCase();

    if (lower === "clear") {
      setLines([]);
      return;
    }
    if (lower.startsWith("echo ")) {
      print(cmd.slice(5));
    } else if (commands[lower]) {
      commands[lower]();
    } else {
      print(`bash: ${cmd}: command not found`, "err");
      print(`type 'help' to see available commands`, "dim");
    }
    pending.push({ text: "", cls: "blank" });
    setLines((prev) => [...prev, ...pending]);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const history = historyRef.current;
    if (e.key === "Enter") {
      run(value);
      setValue("");
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (historyIdxRef.current < history.length - 1) {
        historyIdxRef.current++;
        setValue(history[historyIdxRef.current]);
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (historyIdxRef.current > 0) {
        historyIdxRef.current--;
        setValue(history[historyIdxRef.current]);
      } else {
        historyIdxRef.current = -1;
        setValue("");
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      const partial = value.toLowerCase();
      const names = [
        "help", "whoami", "cat about.txt", "cat experience.txt", "ls projects/",
        "skills", "papers", "social", "open resume", "open cv", "download resume", "download cv", "clear", "echo "
      ];
      const match = names.find((k) => k.startsWith(partial) && k !== partial);
      if (match) setValue(match);
    }
  }

  return (
    <div className="terminal-wrap" onClick={() => inputRef.current?.focus()}>
      <div className="terminal-output" ref={outputRef}>
        {lines.map((l, i) =>
          l.cls === "blank" ? (
            <span key={i} className="term-line blank" />
          ) : (
            <div key={i} className={`term-line ${l.cls}`}>
              {l.text}
            </div>
          )
        )}
      </div>
      <div className="terminal-input-row">
        <span className="terminal-prompt">{PROMPT_HOST}</span>
        <input
          ref={inputRef}
          className="terminal-input"
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="type 'help' to get started"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
        />
      </div>
    </div>
  );
}
