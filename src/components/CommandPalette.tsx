import { useEffect, useMemo, useRef, useState } from "react";
import { docUrl, downloadDoc, documents, profile } from "../data/content";
import { SearchIcon } from "./icons";
import type { TabId } from "../App";

type PaletteItem = {
  icon: string;
  label: string;
  hint: string;
  action: () => void;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: TabId) => void;
  onAskAi: () => void;
};

function PaletteModal({ onClose, onNavigate, onAskAi }: Omit<Props, "open">) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items: PaletteItem[] = useMemo(
    () => [
      { icon: "◉", label: "About", hint: "about.md", action: () => onNavigate("about") },
      { icon: "◈", label: "Experience", hint: "experience.md", action: () => onNavigate("experience") },
      { icon: "<>", label: "Projects", hint: "projects.md", action: () => onNavigate("projects") },
      { icon: "¶", label: "Research", hint: "research.md", action: () => onNavigate("research") },
      { icon: "$_", label: "Terminal", hint: "terminal.sh", action: () => onNavigate("terminal") },
      { icon: "✦", label: "Ask AI about Aditi", hint: "chat with her CV", action: onAskAi },
      { icon: "↓", label: "Download Resume", hint: `${documents.resume.detail} · ${documents.resume.downloadName}`, action: () => downloadDoc("resume") },
      { icon: "↓", label: "Download Full CV", hint: `${documents.cv.detail} · ${documents.cv.downloadName}`, action: () => downloadDoc("cv") },
      { icon: "↗", label: "Open Resume", hint: "resume.pdf", action: () => window.open(docUrl("resume"), "_blank") },
      { icon: "↗", label: "Open Full CV", hint: "cv.pdf", action: () => window.open(docUrl("cv"), "_blank") },
      { icon: "⌥", label: "GitHub", hint: "github.com/Aditi-Chowdhuri", action: () => window.open(profile.github, "_blank") },
      { icon: "in", label: "LinkedIn", hint: "linkedin.com/in/aditi-chowdhuri", action: () => window.open(profile.linkedin, "_blank") },
      { icon: "¶¶", label: "Google Scholar", hint: "scholar.google.com", action: () => window.open(profile.googleScholar, "_blank") },
      { icon: "✉", label: "Email", hint: profile.email, action: () => { location.href = `mailto:${profile.email}`; } }
    ],
    [onNavigate, onAskAi]
  );

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return items.filter(
      (item) => item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, []);

  function pick(item: PaletteItem) {
    item.action();
    onClose();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelected((s) => Math.min(s + 1, filtered.length - 1));
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelected((s) => Math.max(s - 1, 0));
    }
    if (e.key === "Enter" && filtered[selected]) pick(filtered[selected]);
  }

  return (
    <div className="palette-modal">
      <div className="palette-search-row">
        <SearchIcon size={14} />
        <input
          ref={inputRef}
          className="palette-input"
          type="text"
          placeholder="Search commands..."
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setSelected(0); }}
          onKeyDown={onKeyDown}
        />
        <kbd>esc</kbd>
      </div>
      <ul className="palette-list">
        {filtered.length === 0 ? (
          <li className="palette-empty">No commands found</li>
        ) : (
          filtered.map((item, i) => (
            <li
              key={item.label}
              className={`palette-item ${i === selected ? "selected" : ""}`}
              onClick={() => pick(item)}
              onMouseEnter={() => setSelected(i)}
            >
              <div className="palette-item-icon">{item.icon}</div>
              <div className="palette-item-label">
                <strong>{item.label}</strong>
                <span>{item.hint}</span>
              </div>
              <span className="palette-item-hint">↵</span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

export default function CommandPalette({ open, onClose, onNavigate, onAskAi }: Props) {
  return (
    <div
      className={`palette-overlay ${open ? "open" : ""}`}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {open && <PaletteModal onClose={onClose} onNavigate={onNavigate} onAskAi={onAskAi} />}
    </div>
  );
}
