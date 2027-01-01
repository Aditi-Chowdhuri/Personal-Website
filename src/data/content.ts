export type TagColor = "blue" | "purple" | "teal" | "orange";

export type BadgeType = "current" | "work" | "research" | "edu";

export type TimelineEntry = {
  date: string;
  badge: { label: string; type: BadgeType };
  title: string;
  org: string;
  bullets: string[];
  // Optional sub-projects within one role, each with its own heading and bullets.
  sections?: { heading: string; date?: string; bullets: string[] }[];
  current?: boolean;
};

export type Project = {
  name: string;
  icon: "brain" | "chart" | "shield" | "code" | "pencil" | "cpu";
  badge?: { label: string; type: BadgeType };
  description: string;
  tags: { label: string; color: TagColor }[];
  href?: string;
  highlight?: boolean;
};

export type Paper = {
  title: string;
  venue: string;
  doi: string;
  href: string;
};

export type FocusArea = {
  icon: "code" | "brain" | "database" | "cloud";
  title: string;
  description: string;
};

export type TechGroup = {
  label: string;
  color: TagColor;
  items: string[];
};

export type Metric = { num: string; label: string };

export const profile = {
  name: "Aditi Chowdhuri",
  firstName: "Aditi",
  role: "Forward Deployment Consultant · Software Engineer, AI Platforms",
  roleAccent: "EXL",
  location: "New York, NY",
  tagline:
    "Forward Deployment Consultant and Software Engineer (AI Platforms) at EXL, building AI-driven insurance intake platforms end to end, from LangGraph agents and knowledge graphs to AWS infrastructure and CI/CD.",
  phone: "+1 (917) 337-7109",
  email: "anc2207@columbia.edu",
  linkedin: "https://www.linkedin.com/in/aditi-chowdhuri/",
  linkedinLabel: "linkedin/aditi-chowdhuri",
  github: "https://github.com/Aditi-Chowdhuri",
  githubLabel: "github/Aditi-Chowdhuri",
  googleScholar: "https://scholar.google.com/citations?user=IFqewkgAAAAJ&hl=en&oi=ao",
};

// Downloadable documents: a one-page resume for quick screening and the full CV.
export type DocKey = "resume" | "cv";
export const documents: Record<DocKey, { file: string; downloadName: string; label: string; detail: string; blurb: string }> = {
  resume: {
    file: "Aditi_Resume.pdf",
    downloadName: "Aditi_Chowdhuri_Resume.pdf",
    label: "Resume",
    detail: "1 page",
    blurb: "a one-page summary for quick screening"
  },
  cv: {
    file: "Aditi_CV.pdf",
    downloadName: "Aditi_Chowdhuri_CV.pdf",
    label: "Full CV",
    detail: "3 pages",
    blurb: "every role, project and paper in detail"
  }
};

// Bullets and prose support {{...}} to render a highlighted (token-kw) span.
export const aboutProse: string[] = [
  "Columbia CS master's grad (GPA {{3.89}}) and full-stack engineer. Currently a {{Forward Deployment Consultant}} and {{Software Engineer, AI Platforms}} at EXL, owning features end to end on two AI insurance intake platforms: LangGraph agents, a cross-submission knowledge graph on AWS Neptune with plain-English Q&A, AWS infrastructure, Jenkins CI/CD, security and data governance.",
  "Previously built a broker-automation platform at {{Okada & Company}}, the Next.js front end for Remod's {{home-viz.com}}, enterprise software at {{Bank of America}}, and LLM-based code translation research at Columbia's ARISE Lab.",
];

export const aboutMuted =
  "Let's talk React, LLM pipelines, or why the demo always breaks five minutes before the meeting.";

export const metrics: Metric[] = [
  { num: "360", label: "merged commits on EXL's FNOL platform" },
  { num: "59/59", label: "knowledge-graph Q&A tests passed" },
  { num: "3", label: "published papers" },
  { num: "100+", label: "students taught" }
];

export const focusAreas: FocusArea[] = [
  {
    icon: "code",
    title: "Full-Stack Engineering",
    description:
      "Production apps end to end: React, Next.js, Angular front-ends with Node.js, FastAPI, and .NET services."
  },
  {
    icon: "brain",
    title: "AI & LLMs",
    description:
      "LangGraph agents in production, knowledge-graph Q&A on Claude with graph-verified answers, fuzzy entity matching, CLIP image detection, NLP for email intelligence, vision models for deepfake detection."
  },
  {
    icon: "database",
    title: "Data & Databases",
    description:
      "PostgreSQL, AWS Neptune (openCypher), DynamoDB, MongoDB, MySQL. Schema and graph data modelling, query optimization, ingestion pipelines. TA for Columbia's database courses."
  },
  {
    icon: "cloud",
    title: "Cloud & Infra",
    description:
      "AWS (Bedrock, Neptune, DynamoDB, SQS, S3, EC2, RDS, CloudWatch, Secrets Manager), GCP, Docker, Kubernetes, Jenkins CI/CD, shipping, monitoring and scaling real deployments."
  }
];

export const techGroups: TechGroup[] = [
  {
    label: "languages",
    color: "blue",
    items: ["Python", "TypeScript", "JavaScript", "Java", "C", "C++", "C#"]
  },
  {
    label: "front-end",
    color: "purple",
    items: ["React", "Next.js", "Angular", "RTK Query", "TailwindCSS", "D3.js", "Bootstrap"]
  },
  {
    label: "back-end",
    color: "teal",
    items: ["FastAPI", "SQLAlchemy", "Node.js", "Express", "Flask", ".NET", "Firebase"]
  },
  {
    label: "ai / data",
    color: "blue",
    items: ["LangGraph", "LLM Agents", "Claude", "AWS Bedrock", "AWS Neptune", "openCypher", "Fuzzy Matching"]
  },
  {
    label: "data / cloud",
    color: "orange",
    items: ["PostgreSQL", "MongoDB", "SQL", "AWS", "DynamoDB", "SQS", "CloudWatch", "GCP", "Docker", "Kubernetes", "Jenkins"]
  }
];

export const timeline: TimelineEntry[] = [
  {
    date: "Aug 2026 – Present",
    badge: { label: "Current", type: "current" },
    title: "Forward Deployment Consultant · Software Engineer, AI Platforms",
    org: "EXL (ExlService.com, LLC) · Insurance · Band B2 · New Jersey",
    current: true,
    bullets: [
      "Full-stack engineer on two AI-driven insurance intake platforms, owning features end to end across backend, frontend, AI agents, AWS infrastructure, CI/CD, security and data quality."
    ],
    sections: [
      {
        heading: "Risk Intake Platform: AI underwriting intake",
        date: "Nov 2026 – Present",
        bullets: [
          "Owned carrier-backed Name Clearance & Producer Validation and the Knowledge Graph end to end, shipping {{10}} pull requests ({{~12.4K}} lines across 190 files).",
          "Built name clearance with fuzzy matching, strength-ranked matches, “FEIN + name” labelling, brokerage-name fallback and full address parsing; every clearance card explains its score with one-click re-run.",
          "Took the Knowledge Graph from a static mock-up to a live cross-submission feature built from human-reviewed data in PostgreSQL, so each broker or insured is one node across the whole book.",
          "Designed an asynchronous AWS Neptune sync worker with queueing, retries, backoff and dead-letter state so submissions never block, plus backfill and re-sync scripts.",
          "Built “Ask the graph”, a plain-English Q&A agent with follow-ups on Claude Haiku 5.5 via EXL's Exlerate AI Gateway; answers verified against the graph, rule-based fallback, {{59/59}} live test questions answered across 12 graphs.",
          "Added underwriting signals (blockers, inferred links with evidence quotes, TIV, NAICS codes, Location IDs) and made large graphs usable with search, zoom, side panel and folded location groups.",
          "Audited every saved graph to remove duplicate and misleading nodes; all {{14}} dev graphs pass an automated audit and match Neptune exactly.",
          "Cut dashboard stalls from ~5 s to {{~80 ms}} and post-deploy first load from ~6 s to {{0.5 s}}; made submission pages {{2.5–5x}} and the Graph tab {{2.3x}} faster.",
          "Wrote a client demo guide of openCypher queries and developer docs for Neptune access and the graph API."
        ]
      },
      {
        heading: "FNOL Claims Intake Platform: AI claims intake",
        date: "Aug 2026 – Nov 2026",
        bullets: [
          "Largest single contributor ({{360}} merged commits); took the product from an in-memory prototype to a database-backed, queue-driven, monitored application with Compliance-approved security.",
          "Built core LangGraph agents in the live pipeline: Validation (policy checks, duplicates, risk, propensity, reserve), Orchestrator (AI-chosen next step with rule fallback), QA (automated extraction accuracy scoring) and Decision Support.",
          "Scaled the platform on AWS with DynamoDB shared state, SQS multi-worker processing, dead-letter queues, retries and crash recovery; migrated storage to RDS PostgreSQL.",
          "Built the Jenkins CI/CD pipeline (build, test, security scan, EC2 deploy, smoke tests) and fixed backend tests that had never run in CI.",
          "Delivered security and governance for Compliance sign-off: encryption, session controls, consent and data-subject requests, legal holds, retention, append-only audit trail and fairness reports.",
          "Reworked error handling in 10 phases and added CloudWatch logging, metrics, alarms and automatic down detection for services, servers and third-party dependencies.",
          "Built the Next.js reporting UI: Claims Insights dashboard (KPIs vs. SLA), live system status and AI quality evaluation reports."
        ]
      }
    ]
  },
  {
    date: "Sep 2025 – Dec 2025",
    badge: { label: "Internship", type: "work" },
    title: "Software Engineer Intern",
    org: "Okada & Company · New York, NY",
    bullets: [
      "Engineered a scalable real-estate platform in React for property management, broker collaboration, and workflow automation across {{1K+}} active listings.",
      "Designed distributed intelligent agents automating broker-client workflows: email triage, calendar-driven showings, automated follow-ups.",
      "Consolidated property, space and inquiry data into a centralized dashboard, cutting manual input and raising broker efficiency {{20%}}.",
      "Shipped kanban pipelines, voice-driven commands, and a PWA build for offline, mobile-first access."
    ]
  },
  {
    date: "Jun 2025 – Dec 2025",
    badge: { label: "Internship", type: "work" },
    title: "Front-End Developer Intern (Columbia Build Lab)",
    org: "Remod · New York, NY",
    bullets: [
      "Delivered the production Next.js landing page for Remod's AI remodeling platform home-viz.com.",
      "Built secure multi-role onboarding with Supabase auth + PostgreSQL; automated contractor ingestion with Python + Google Maps API, expanding coverage {{40%}}.",
      "Implemented CLIP-based image detection linking rendered designs to local contractor inventory."
    ]
  },
  {
    date: "Sep 2024 – May 2026",
    badge: { label: "Teaching", type: "edu" },
    title: "Teaching Assistant II",
    org: "Columbia University, Dept. of Computer Science · New York, NY",
    bullets: [
      "Course Assistant (Fall 2024), then Teaching Assistant II across five terms through Spring 2026, supporting {{100+}} students.",
      "COMS 4111: Introduction to Databases",
      "COMS 4223: Networks, Crowds, and the Web",
      "COMS 4705: Natural Language Processing",
      "COMS 2132: Intermediate Computing in Python",
      "Led office hours, review sessions, and project mentorship across all courses."
    ]
  },
  {
    date: "Sep 2024 – Dec 2024",
    badge: { label: "Research", type: "research" },
    title: "Research Intern",
    org: "ARISE Lab, Columbia University",
    bullets: [
      "Curated and expanded the PrimeVal dataset benchmarking LLMs on vulnerable code translation.",
      "Designed C-to-Rust translation workflows with LLMs to study migration toward memory-safe languages.",
      "Ran experiments on the semantic understanding and reliability of LLM-based code translation for AI-assisted secure software development."
    ]
  },
  {
    date: "Aug 2024 – Dec 2025",
    badge: { label: "Education", type: "edu" },
    title: "M.S. Computer Science",
    org: "Columbia University · GPA 3.89/4.0",
    bullets: [
      "Courses: Advanced Database Systems, NLP, User Interface Design, Algorithms for Data Science, Programming Languages & Translators."
    ]
  },
  {
    date: "Jun 2022 – Jul 2024",
    badge: { label: "Work", type: "work" },
    title: "Software Engineer",
    org: "Bank of America · Mumbai, IN",
    bullets: [
      "Scaled CORA, a client onboarding & risk assessment portal in Angular; adoption up {{30%}}.",
      "Engineered .NET backend services for secure cross-unit client communication, deployed enterprise-wide.",
      "Automated regulatory reporting with Autosys, cutting manual workloads {{40%+}}; built NLP pipelines structuring client email data for hedging strategies ({{25%}} faster processing)."
    ]
  },
  {
    date: "Jul 2021 – Oct 2021",
    badge: { label: "Internship", type: "work" },
    title: "Software Developer Intern",
    org: "Tata Consultancy Services · Mumbai, IN",
    bullets: [
      "Built and maintained scalable Spring Boot microservices, improving the reliability and modularity of enterprise applications.",
      "Optimized MySQL/PostgreSQL persistence and refactored core logic, cutting runtime {{10%}}."
    ]
  },
  {
    date: "Aug 2020 – Dec 2020",
    badge: { label: "Internship", type: "work" },
    title: "Web Developer Intern",
    org: "Trikon Technologies · Noida, IN",
    bullets: [
      "Rebuilt company site with React + Firebase: {{35%}} faster loads, {{20%}} longer mobile sessions.",
      "Integrated Node.js REST APIs, improving information fetch speed {{30%}}."
    ]
  },
  {
    date: "2018 – 2022",
    badge: { label: "Education", type: "edu" },
    title: "B.Tech Computer Science & Engineering",
    org: "Vellore Institute of Technology · GPA 3.99/4.0",
    bullets: ["Courses: Database, Web Programming, Data Visualization.", "Special Achievers and Achievers Award 2021."]
  }
];

export const projects: Project[] = [
  {
    name: "Ask-Aditi RAG Chatbot",
    href: "https://github.com/Aditi-Chowdhuri/Personal-Website",
    icon: "brain",
    badge: { label: "New", type: "research" },
    highlight: true,
    description:
      "The assistant on this site: retrieval-augmented Q&A over my CV with hybrid BM25 + bge-small embedding search, a vector index built at deploy time, grounding guards, and an open-source LLM (Qwen2.5, sized to the visitor's GPU) running in the browser on WebGPU, with no server. An eval of 60+ recruiter questions gates every deploy.",
    tags: [
      { label: "RAG", color: "blue" },
      { label: "WebLLM", color: "purple" },
      { label: "Transformers.js", color: "teal" },
      { label: "TypeScript", color: "orange" }
    ]
  },
  {
    name: "Foodgasm",
    href: "https://github.com/Aditi-Chowdhuri/Foodgasm",
    icon: "brain",
    badge: { label: "Featured", type: "current" },
    highlight: true,
    description:
      "Full-stack recipe generator with a real-time computer vision pipeline: Microsoft Phi 3.5 Vision scans fridge inventory and recommends personalized meal plans with calorie estimates.",
    tags: [
      { label: "React", color: "purple" },
      { label: "FastAPI", color: "teal" },
      { label: "Phi 3.5 Vision", color: "blue" },
      { label: "LLMs", color: "orange" }
    ]
  },
  {
    name: "Deepfake Detection with ViTs",
    href: "https://github.com/Aditi-Chowdhuri/Vision-Transformers-for-Image-Forgery-and-Deepfake-Detection",
    icon: "shield",
    badge: { label: "Featured", type: "current" },
    highlight: true,
    description:
      "Vision Transformer pipeline for detecting image forgeries and deepfakes, with scalable training and inference on large image datasets.",
    tags: [
      { label: "Vision Transformers", color: "purple" },
      { label: "PyTorch", color: "blue" },
      { label: "Computer Vision", color: "orange" }
    ]
  },
  {
    name: "Tutor AI",
    href: "https://github.com/Aditi-Chowdhuri/TutorAI",
    icon: "chart",
    description:
      "Real-time posture correction with PoseNet + TensorFlow in a React interface that analyzes body alignment and gives adaptive feedback.",
    tags: [
      { label: "PoseNet", color: "purple" },
      { label: "TensorFlow", color: "blue" },
      { label: "React", color: "teal" }
    ]
  },
  {
    name: "BabyShield",
    icon: "cpu",
    description:
      "IoT infant monitoring to help prevent SIDS, using Raspberry Pi, MLX90614 sensors, and PoseNet posture detection with a Flask dashboard for live video, temperature, and parental alerts.",
    tags: [
      { label: "Raspberry Pi", color: "orange" },
      { label: "IoT", color: "teal" },
      { label: "Flask", color: "blue" }
    ]
  },
  {
    name: "Visual Hertz",
    icon: "pencil",
    description:
      "AR-enabled web app converting live classroom audio to real-time captions for deaf students, using Google Speech-to-Text on Raspberry Pi with recordings and quizzes.",
    tags: [
      { label: "Speech-to-Text", color: "purple" },
      { label: "OpenCV", color: "blue" },
      { label: "Accessibility", color: "teal" }
    ]
  },
  {
    name: "COVID-19 Tracker",
    href: "https://github.com/Aditi-Chowdhuri/Covid-19",
    icon: "code",
    description:
      "Real-time SARS-CoV-2 progression tracker with interactive visualizations, built on React and Firebase.",
    tags: [
      { label: "React", color: "purple" },
      { label: "Firebase", color: "teal" },
      { label: "Data Viz", color: "orange" }
    ]
  }
];

// Recruiter-facing strengths for the chatbot. Each one is backed by a CV bullet.
export const strengths: string[] = [
  "End-to-end ownership: largest single contributor on EXL's FNOL claims platform (360 merged commits), and owned Name Clearance & Producer Validation and the Knowledge Graph end to end on the Risk Intake platform.",
  "Production AI: LangGraph agents (Validation, Orchestrator, QA, Decision Support) in a live insurance pipeline, and a plain-English knowledge-graph Q&A agent on Claude that passed 59/59 live test questions.",
  "Cloud and reliability: queue-driven AWS architecture (DynamoDB, SQS, RDS PostgreSQL, Neptune) with retries, dead-letter queues, crash recovery, CloudWatch alarms and Jenkins CI/CD.",
  "Performance: cut dashboard stalls from ~5 s to ~80 ms and first load from ~6 s to 0.5 s; made submission pages 2.5–5x faster.",
  "Full-stack range: React, Next.js and Angular front ends with FastAPI, Node.js and .NET back ends.",
  "Security and compliance: delivered Compliance-approved encryption, consent, legal holds, retention, audit trail and fairness reports.",
  "Research and teaching: 3 published papers on federated learning, LLM code-translation research at Columbia, and Teaching Assistant for 100+ students."
];

// Industries Aditi has worked in, for "what domains / industries" questions.
export const industries: string[] = [
  "Insurance: AI underwriting and claims intake platforms at EXL (2026 – present)",
  "Banking and financial services: client onboarding, risk and regulatory reporting at Bank of America (2022 – 2024)",
  "Real estate: broker automation platform at Okada & Company (2025)",
  "AI home remodeling: Remod's home-viz.com, via Columbia Build Lab (2025)",
  "Enterprise IT services: Tata Consultancy Services internship (2021)",
  "Academic research and teaching: Columbia ARISE Lab and Columbia CS department (2024 – 2026)"
];

export const awards: string[] = [
  "SheHacks 2021: Overall 1st Prize + Best use of Hardware (70 teams)",
  "WiCS 2021: Overall 2nd Prize + Best use of Hardware (100 teams)",
  "UNIHack 2020: Overall 2nd place (50 teams)",
  "yuHacks 2021: Best use of Google Cloud (50 teams)",
  "Women Techies 2019: Winner, 1st place"
];

export const papers: Paper[] = [
  {
    title: "Temporal Weighted Averaging for Asynchronous Federated Learning",
    venue: "Computational Intelligence and Neuroscience 2021, Hindawi",
    doi: "10.1155/2021/5844728",
    href: "https://doi.org/10.1155/2021/5844728"
  },
  {
    title: "Progressive Search Personalization and Privacy Protection Using Federated Learning",
    venue: "Expert Systems, Wiley",
    doi: "10.1111/exsy.13318",
    href: "https://doi.org/10.1111/exsy.13318"
  },
  {
    title: "Suraksha: The Ultimate Self-Defense Kit for Women",
    venue: "International Journal of Engineering Research & Technology (IJERT), Vol. 12, Issue 02, 2023",
    doi: "10.5281/zenodo.18397521",
    href: "https://doi.org/10.5281/zenodo.18397521"
  }
];

export function docUrl(key: DocKey): string {
  return `${import.meta.env.BASE_URL}${documents[key].file}`;
}

/** Triggers a download (rather than opening the PDF in a tab). */
export function downloadDoc(key: DocKey): void {
  const a = document.createElement("a");
  a.href = docUrl(key);
  a.download = documents[key].downloadName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
