export type TagColor = "blue" | "purple" | "teal" | "orange";

export type BadgeType = "current" | "work" | "research" | "edu";

export type TimelineEntry = {
  date: string;
  badge: { label: string; type: BadgeType };
  title: string;
  org: string;
  bullets: string[];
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
  role: "Forward Deployment Consultant",
  roleAccent: "EXL",
  location: "New York, NY",
  tagline:
    "Forward Deployment Consultant at EXL — turning full-stack and AI engineering into deployed products for the insurance industry.",
  phone: "+1 (917) 337-7109",
  email: "anc2207@columbia.edu",
  linkedin: "https://www.linkedin.com/in/aditi-chowdhuri/",
  linkedinLabel: "linkedin/aditi-chowdhuri",
  github: "https://github.com/Aditi-Chowdhuri",
  githubLabel: "github/Aditi-Chowdhuri",
  googleScholar: "https://scholar.google.com/citations?user=IFqewkgAAAAJ&hl=en&oi=ao",
  resumeFile: "Aditi_CV.pdf"
};

// Bullets and prose support {{...}} to render a highlighted (token-kw) span.
export const aboutProse: string[] = [
  "Columbia CS master's grad (GPA {{3.89}}) and full-stack engineer. Currently a {{Forward Deployment Consultant}} at EXL, embedding with insurance clients to ship AI-driven products. Previously built a broker-automation platform at {{Okada & Company}}, enterprise software at {{Bank of America}}, and LLM-based code translation research at Columbia's ARISE Lab.",
];

export const aboutMuted =
  "Let's talk React, LLM pipelines, or why the demo always breaks five minutes before the meeting.";

export const metrics: Metric[] = [
  { num: "1K+", label: "listings automated" },
  { num: "3", label: "published papers" },
  { num: "100+", label: "students taught" },
  { num: "40%", label: "reporting workload automated" }
];

export const focusAreas: FocusArea[] = [
  {
    icon: "code",
    title: "Full-Stack Engineering",
    description:
      "Production apps end to end — React, Next.js, Angular front-ends with Node.js, FastAPI, and .NET services."
  },
  {
    icon: "brain",
    title: "AI & LLMs",
    description:
      "LLM-powered pipelines, CLIP image detection, NLP for email intelligence, vision models for deepfake detection."
  },
  {
    icon: "database",
    title: "Data & Databases",
    description:
      "PostgreSQL, MongoDB, MySQL — schema design, query optimization, ingestion pipelines. TA for Columbia's database courses."
  },
  {
    icon: "cloud",
    title: "Cloud & Infra",
    description:
      "AWS (S3, EC2, RDS, SQS, SNS), GCP, Docker, Kubernetes, Jenkins — shipping and scaling real deployments."
  }
];

export const techGroups: TechGroup[] = [
  {
    label: "languages",
    color: "blue",
    items: ["Python", "TypeScript", "JavaScript", "Java", "C++", "C#"]
  },
  {
    label: "front-end",
    color: "purple",
    items: ["React", "Next.js", "Angular", "TailwindCSS", "D3.js"]
  },
  {
    label: "back-end",
    color: "teal",
    items: ["Node.js", "FastAPI", "Flask", ".NET", "Express", "Firebase"]
  },
  {
    label: "data / cloud",
    color: "orange",
    items: ["PostgreSQL", "MongoDB", "SQL", "AWS", "GCP", "Docker", "Kubernetes"]
  }
];

export const timeline: TimelineEntry[] = [
  {
    date: "2026 – Present",
    badge: { label: "Current", type: "current" },
    title: "Forward Deployment Consultant",
    org: "EXL (ExlService.com, LLC) · Insurance · Band B2",
    current: true,
    bullets: [
      "Forward Deployment Consultant in EXL's Insurance business, embedding with clients to deploy AI-driven solutions.",
      "Bridging engineering and delivery — translating full-stack and LLM capabilities into production for insurance workflows."
    ]
  },
  {
    date: "Sep 2025 – Dec 2025",
    badge: { label: "Internship", type: "work" },
    title: "Software Engineer Intern",
    org: "Okada & Company · New York, NY",
    bullets: [
      "Engineered a scalable real-estate platform in React — property management, broker collaboration, and workflow automation across {{1K+}} active listings.",
      "Designed distributed intelligent agents automating broker-client workflows: email triage, calendar-driven showings, automated follow-ups — broker efficiency up {{20%}}.",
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
      "Course Assistant (Fall 2024), then Teaching Assistant II across five terms through Spring 2026 — supporting {{100+}} students.",
      "COMS 4111 — Introduction to Databases",
      "COMS 4223 — Networks, Crowds, and the Web",
      "COMS 4705 — Natural Language Processing",
      "COMS 2132 — Intermediate Computing in Python",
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
      "Designed C-to-Rust translation workflows with LLMs to study migration toward memory-safe languages."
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
      "Scaled CORA, a client onboarding & risk assessment portal in Angular — adoption up {{30%}}.",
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
      "Built scalable Spring Boot microservices; optimized MySQL/PostgreSQL persistence, cutting runtime {{10%}}."
    ]
  },
  {
    date: "Aug 2020 – Dec 2020",
    badge: { label: "Internship", type: "work" },
    title: "Web Developer Intern",
    org: "Trikon Technologies · Noida, IN",
    bullets: [
      "Rebuilt company site with React + Firebase — {{35%}} faster loads, {{20%}} longer mobile sessions."
    ]
  },
  {
    date: "2018 – 2022",
    badge: { label: "Education", type: "edu" },
    title: "B.Tech Computer Science & Engineering",
    org: "Vellore Institute of Technology · GPA 3.99/4.0",
    bullets: ["Special Achievers Award 2021."]
  }
];

export const projects: Project[] = [
  {
    name: "Foodgasm",
    icon: "brain",
    badge: { label: "Featured", type: "current" },
    highlight: true,
    description:
      "Full-stack recipe generator with a real-time computer vision pipeline — Microsoft Phi 3.5 Vision scans fridge inventory and recommends personalized meal plans with calorie estimates.",
    tags: [
      { label: "React", color: "purple" },
      { label: "FastAPI", color: "teal" },
      { label: "Phi 3.5 Vision", color: "blue" },
      { label: "LLMs", color: "orange" }
    ]
  },
  {
    name: "Deepfake Detection with ViTs",
    icon: "shield",
    badge: { label: "Featured", type: "current" },
    highlight: true,
    description:
      "Vision Transformer pipeline for detecting image forgeries and deepfakes — scalable training and inference on large image datasets.",
    tags: [
      { label: "Vision Transformers", color: "purple" },
      { label: "PyTorch", color: "blue" },
      { label: "Computer Vision", color: "orange" }
    ]
  },
  {
    name: "Tutor AI",
    icon: "chart",
    description:
      "Real-time posture correction with PoseNet + TensorFlow in a React interface — analyzes body alignment and gives adaptive feedback.",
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
      "IoT infant monitoring to help prevent SIDS — Raspberry Pi, MLX90614 sensors, and PoseNet posture detection with a Flask dashboard for live video, temperature, and parental alerts.",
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
      "AR-enabled web app converting live classroom audio to real-time captions for deaf students — Google Speech-to-Text on Raspberry Pi with recordings and quizzes.",
    tags: [
      { label: "Speech-to-Text", color: "purple" },
      { label: "OpenCV", color: "blue" },
      { label: "Accessibility", color: "teal" }
    ]
  },
  {
    name: "COVID-19 Tracker",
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

export const awards: string[] = [
  "SheHacks 2021 — Overall 1st Prize + Best use of Hardware (70 teams)",
  "WiCS 2021 — Overall 2nd Prize + Best use of Hardware (100 teams)",
  "UNIHack 2020 — Overall 2nd place (50 teams)",
  "yuHacks 2021 — Best use of Google Cloud (50 teams)",
  "Women Techies 2019 — Winner, 1st place"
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
    venue: "International Journal of Engineering Research & Technology (IJERT), Vol. 12, Issue 02",
    doi: "10.5281/zenodo.18397521",
    href: "https://doi.org/10.5281/zenodo.18397521"
  }
];

export function resumeUrl(): string {
  return `${import.meta.env.BASE_URL}${profile.resumeFile}`;
}
