import React, { useCallback, useEffect, useRef, useState } from "react";
import Terminal from "./components/Terminal";
import CommandPalette from "./components/CommandPalette";
import {
  ArrowRightIcon,
  BriefcaseIcon,
  CodeIcon,
  ExternalIcon,
  FileIcon,
  FocusIcon,
  GitHubIcon,
  LinkedInIcon,
  MailIcon,
  PhoneIcon,
  PinIcon,
  ProjectIcon,
  ScholarIcon,
  SearchIcon,
  TerminalIcon,
  UserIcon
} from "./components/icons";
import {
  aboutMuted,
  aboutProse,
  awards,
  focusAreas,
  metrics,
  papers,
  profile,
  projects,
  resumeUrl,
  techGroups,
  timeline
} from "./data/content";

export type TabId = "about" | "experience" | "projects" | "research" | "terminal";

const TABS: { id: TabId; label: string; icon: React.ReactElement }[] = [
  { id: "about", label: "about.md", icon: <UserIcon size={12} stroke={2} /> },
  { id: "experience", label: "experience.md", icon: <BriefcaseIcon size={12} stroke={2} /> },
  { id: "projects", label: "projects.md", icon: <CodeIcon size={12} stroke={2} /> },
  { id: "research", label: "research.md", icon: <ScholarIcon size={12} stroke={2} /> },
  { id: "terminal", label: "terminal.sh", icon: <TerminalIcon /> }
];

// Renders {{...}} spans in content strings as highlighted keyword tokens.
function hl(text: string): React.ReactNode {
  const parts = text.split(/(\{\{.+?\}\})/g);
  return parts.map((part, i) => {
    const m = part.match(/^\{\{(.+)\}\}$/);
    return m ? (
      <span key={i} className="token-kw">
        {m[1]}
      </span>
    ) : (
      part
    );
  });
}

function LineNumbers({ contentRef, active }: { contentRef: React.RefObject<HTMLDivElement | null>; active: boolean }) {
  const [count, setCount] = useState(40);

  useEffect(() => {
    if (!active) return;
    const el = contentRef.current;
    if (!el) return;
    const update = () => setCount(Math.max(Math.ceil(el.scrollHeight / 24.5), 30));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [active, contentRef]);

  return (
    <div className="line-numbers">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>{i + 1}</div>
      ))}
    </div>
  );
}

function EditorPage({ id, active, children }: { id: TabId; active: boolean; children: React.ReactNode }) {
  const contentRef = useRef<HTMLDivElement>(null);
  return (
    <article className={`page ${active ? "active" : ""}`} data-page={id}>
      <LineNumbers contentRef={contentRef} active={active} />
      <div className="page-content" ref={contentRef}>
        {children}
      </div>
    </article>
  );
}

function AboutPage() {
  return (
    <>
      <div className="code-comment"># about.md</div>
      <h2 className="page-title">{profile.name}</h2>
      <p className="hero-sub">
        {profile.role} · <span className="token-teal">{profile.roleAccent}</span> · {profile.location}
      </p>

      <div className="prose tight">
        <p>{profile.tagline}</p>
        {aboutProse.map((p, i) => (
          <p key={i}>{hl(p)}</p>
        ))}
        <p className="muted-text">{aboutMuted}</p>
      </div>

      <div className="metrics-row">
        {metrics.map((m) => (
          <div className="metric" key={m.label}>
            <span className="metric-num">{m.num}</span>
            <span className="metric-label">{m.label}</span>
          </div>
        ))}
      </div>

      <div className="section-header">
        <span className="code-comment">{"// focus areas"}</span>
      </div>
      <div className="cards-grid">
        {focusAreas.map((f) => (
          <div className="card" key={f.title}>
            <div className="card-icon">
              <FocusIcon name={f.icon} />
            </div>
            <h4>{f.title}</h4>
            <p>{f.description}</p>
          </div>
        ))}
      </div>

      <div className="section-header">
        <span className="code-comment">{"// stack"}</span>
      </div>
      <div className="tech-section">
        {techGroups.map((g) => (
          <div className="tech-group" key={g.label}>
            <span className="tech-group-label">{g.label}</span>
            <div className="tech-tags">
              {g.items.map((item) => (
                <span key={item} className={`tag tag-${g.color}`}>
                  {item}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function ExperiencePage({ active }: { active: boolean }) {
  const [shown, setShown] = useState(0);
  const [lineDrawn, setLineDrawn] = useState(false);

  useEffect(() => {
    if (!active) return;
    const timers: ReturnType<typeof setTimeout>[] = timeline.map((_, i) =>
      setTimeout(() => setShown((s) => Math.max(s, i + 1)), 80 + i * 90)
    );
    timers.push(setTimeout(() => setLineDrawn(true), 150));
    return () => timers.forEach(clearTimeout);
  }, [active]);

  return (
    <>
      <div className="code-comment"># experience.md</div>
      <h2 className="page-title">Timeline</h2>

      <div className={`timeline ${lineDrawn ? "line-drawn" : ""}`}>
        {timeline.map((item, i) => (
          <div
            key={`${item.title}-${item.date}`}
            className={`timeline-item ${item.current ? "current" : ""} ${i < shown ? "visible" : ""}`}
          >
            <div className="timeline-dot" />
            <div className="timeline-body">
              <div className="tl-meta">
                <span className="tl-date">{item.date}</span>
                <span className={`tl-badge badge-${item.badge.type}`}>{item.badge.label}</span>
              </div>
              <h3 className="tl-title">{item.title}</h3>
              <p className="tl-org">{item.org}</p>
              {item.bullets.length > 0 && (
                <ul className="tl-bullets">
                  {item.bullets.map((b, j) => (
                    <li key={j}>{hl(b)}</li>
                  ))}
                </ul>
              )}
              {item.sections?.map((s) => (
                <div key={s.heading} className="tl-section">
                  <div className="tl-section-head">
                    <span className="tl-section-title">{s.heading}</span>
                    {s.date && <span className="tl-date">{s.date}</span>}
                  </div>
                  <ul className="tl-bullets">
                    {s.bullets.map((b, j) => (
                      <li key={j}>{hl(b)}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function ProjectsPage() {
  return (
    <>
      <div className="code-comment"># projects.md</div>
      <h2 className="page-title">Projects</h2>

      <div className="projects-grid">
        {projects.map((p) => (
          <div key={p.name} className={`project-card ${p.highlight ? "project-card-highlight" : ""}`}>
            <div className="project-card-header">
              <ProjectIcon name={p.icon} />
              <h3>{p.name}</h3>
              {p.badge && <span className={`tl-badge badge-${p.badge.type}`}>{p.badge.label}</span>}
              {p.href && (
                <a href={p.href} target="_blank" rel="noreferrer" className="project-link-icon">
                  <ExternalIcon />
                </a>
              )}
            </div>
            <p className="project-desc">{p.description}</p>
            <div className="project-tags">
              {p.tags.map((t) => (
                <span key={t.label} className={`tag tag-${t.color}`}>
                  {t.label}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="section-header">
        <span className="code-comment">{"// hackathon wins"}</span>
      </div>
      <ul className="tl-bullets" style={{ marginBottom: 24 }}>
        {awards.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>

      <div className="projects-footer">
        <a href={profile.github} target="_blank" rel="noreferrer" className="view-all-link">
          View all on GitHub
          <ArrowRightIcon />
        </a>
      </div>
    </>
  );
}

function ResearchPage() {
  return (
    <>
      <div className="code-comment"># research.md</div>
      <h2 className="page-title">Research & Publications</h2>

      <div className="prose tight">
        <p>
          Published research in <span className="token-teal">federated learning</span> and privacy-preserving
          personalization, plus work on LLM-based code translation at Columbia's ARISE Lab.
        </p>
      </div>

      <div className="projects-grid" style={{ gridTemplateColumns: "1fr" }}>
        {papers.map((p) => (
          <div key={p.doi} className="project-card">
            <div className="project-card-header">
              <ScholarIcon size={15} stroke={2} />
              <h3>{p.title}</h3>
              <a href={p.href} target="_blank" rel="noreferrer" className="project-link-icon">
                <ExternalIcon />
              </a>
            </div>
            <p className="project-desc">{p.venue}</p>
            <div className="paper-doi">
              DOI:{" "}
              <a href={p.href} target="_blank" rel="noreferrer">
                {p.doi}
              </a>
            </div>
          </div>
        ))}
      </div>

      <div className="projects-footer">
        <a href={profile.googleScholar} target="_blank" rel="noreferrer" className="view-all-link">
          View on Google Scholar
          <ArrowRightIcon />
        </a>
      </div>
    </>
  );
}

// Shows profile.jpg from public/ if it exists; falls back to initials if not.
// object-position focuses the round crop on the face in the graduation photo.
function Avatar() {
  const [failed, setFailed] = useState(false);
  const src = `${import.meta.env.BASE_URL}profile.jpg`;
  if (failed) return <div className="avatar-initials">AC</div>;
  return (
    <span className="avatar">
      <img
        className="avatar-img"
        src={src}
        alt="Aditi Chowdhuri"
        onError={() => setFailed(true)}
      />
    </span>
  );
}

function TreeFolder({ name, children }: { name: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <div className={`tree-folder ${open ? "open" : "closed"}`}>
      <button className="tree-folder-header" onClick={() => setOpen((o) => !o)}>
        <span className="chevron">▾</span>
        <span className="folder-name">{name}</span>
      </button>
      <div className="tree-folder-contents">{children}</div>
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>("about");
  const [paletteOpen, setPaletteOpen] = useState(false);

  const navigate = useCallback((tab: TabId) => setActiveTab(tab), []);
  const closePalette = useCallback(() => setPaletteOpen(false), []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
      if (e.key === "Escape") setPaletteOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const breadcrumbLabel = activeTab === "terminal" ? "terminal.sh" : `${activeTab}.md`;

  return (
    <>
      <div className="app">
        <div className="activity-bar">
          <div className="activity-top">
            <button
              className={`activity-btn ${activeTab === "about" ? "active" : ""}`}
              title="About"
              onClick={() => navigate("about")}
            >
              <UserIcon />
            </button>
            <button
              className={`activity-btn ${activeTab === "experience" ? "active" : ""}`}
              title="Experience"
              onClick={() => navigate("experience")}
            >
              <BriefcaseIcon />
            </button>
            <button
              className={`activity-btn ${activeTab === "projects" ? "active" : ""}`}
              title="Projects"
              onClick={() => navigate("projects")}
            >
              <CodeIcon />
            </button>
            <button
              className={`activity-btn ${activeTab === "research" ? "active" : ""}`}
              title="Research"
              onClick={() => navigate("research")}
            >
              <ScholarIcon size={22} />
            </button>
          </div>
          <div className="activity-bottom">
            <a href={profile.github} target="_blank" rel="noreferrer" className="activity-btn" title="GitHub">
              <GitHubIcon />
            </a>
            <a href={profile.linkedin} target="_blank" rel="noreferrer" className="activity-btn" title="LinkedIn">
              <LinkedInIcon />
            </a>
            <a href={profile.googleScholar} target="_blank" rel="noreferrer" className="activity-btn" title="Google Scholar">
              <ScholarIcon />
            </a>
          </div>
        </div>

        <aside className="sidebar">
          <div className="sidebar-title">EXPLORER</div>

          <div className="file-tree">
            <TreeFolder name="ADITI">
              <div className="profile-card">
                <div className="avatar-wrap">
                  <Avatar />
                  <span className="status-dot" />
                </div>
                <div className="profile-text">
                  <h1 className="profile-name">Aditi Chowdhuri</h1>
                  <p className="profile-role">
                    {profile.role} · <span className="token-teal">{profile.roleAccent}</span>
                  </p>
                </div>
              </div>
            </TreeFolder>

            <TreeFolder name="CONTACT">
              <ul className="tree-list">
                <li className="tree-item">
                  <span className="tree-icon">
                    <MailIcon />
                  </span>
                  <a href={`mailto:${profile.email}`}>{profile.email}</a>
                </li>
                <li className="tree-item">
                  <span className="tree-icon">
                    <PhoneIcon />
                  </span>
                  {profile.phone}
                </li>
                <li className="tree-item">
                  <span className="tree-icon">
                    <PinIcon />
                  </span>
                  {profile.location}
                </li>
              </ul>
            </TreeFolder>

            <TreeFolder name="LINKS">
              <ul className="tree-list">
                <li className="tree-item file">
                  <span className="tree-icon">
                    <GitHubIcon size={13} />
                  </span>
                  <a href={profile.github} target="_blank" rel="noreferrer">
                    {profile.githubLabel}
                  </a>
                </li>
                <li className="tree-item file">
                  <span className="tree-icon">
                    <LinkedInIcon size={13} />
                  </span>
                  <a href={profile.linkedin} target="_blank" rel="noreferrer">
                    {profile.linkedinLabel}
                  </a>
                </li>
                <li className="tree-item file">
                  <span className="tree-icon">
                    <ScholarIcon size={13} stroke={2} />
                  </span>
                  <a href={profile.googleScholar} target="_blank" rel="noreferrer">
                    google-scholar
                  </a>
                </li>
                <li className="tree-item file">
                  <span className="tree-icon file-pdf">
                    <FileIcon />
                  </span>
                  <a href={resumeUrl()} target="_blank" rel="noreferrer">
                    resume.pdf
                  </a>
                </li>
              </ul>
            </TreeFolder>
          </div>
        </aside>

        <div className="editor-area">
          <div className="tab-bar">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                className={`editor-tab ${tab.id === "terminal" ? "tab-terminal" : ""} ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => navigate(tab.id)}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
            <div className="tab-spacer" />
            <button className="tab-palette-btn" title="Command Palette (⌘K)" onClick={() => setPaletteOpen(true)}>
              <SearchIcon />
              <span>⌘K</span>
            </button>
          </div>

          <div className="breadcrumb">
            <span className="bc-root">portfolio</span>
            <span className="bc-sep">›</span>
            <span className="bc-current">{breadcrumbLabel}</span>
          </div>

          <div className="editor-content">
            <EditorPage id="about" active={activeTab === "about"}>
              <AboutPage />
            </EditorPage>
            <EditorPage id="experience" active={activeTab === "experience"}>
              <ExperiencePage
                key={activeTab === "experience" ? "active" : "inactive"}
                active={activeTab === "experience"}
              />
            </EditorPage>
            <EditorPage id="projects" active={activeTab === "projects"}>
              <ProjectsPage />
            </EditorPage>
            <EditorPage id="research" active={activeTab === "research"}>
              <ResearchPage />
            </EditorPage>
            <article className={`page page-terminal ${activeTab === "terminal" ? "active" : ""}`} data-page="terminal">
              <Terminal active={activeTab === "terminal"} />
            </article>
          </div>
        </div>
      </div>

      <CommandPalette open={paletteOpen} onClose={closePalette} onNavigate={navigate} />

      <div className="status-bar">
        <div className="status-left">
          <span className="status-item">
            <GitHubIcon size={11} />
            main
          </span>
          <span className="status-item">EXL · Forward Deployment Consultant · Software Engineer, AI Platforms</span>
        </div>
        <div className="status-right">
          <span className="status-item">React · Python · LLMs</span>
          <span className="status-item">{profile.location}</span>
        </div>
      </div>
    </>
  );
}
