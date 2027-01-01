import { useEffect, useRef, useState } from "react";
import { docUrl, documents, type DocKey } from "../data/content";
import { DownloadIcon, ExternalIcon, FileIcon } from "./icons";

const KEYS: DocKey[] = ["resume", "cv"];

/** About-page buttons: download the one-page resume (primary) or the full CV. */
export function DocButtons() {
  return (
    <>
      {KEYS.map((k, i) => (
        <a key={k} className={`btn ${i === 0 ? "btn-primary" : ""}`} href={docUrl(k)} download={documents[k].downloadName}>
          <DownloadIcon />
          {documents[k].label}
          <span className="btn-detail">{documents[k].detail}</span>
        </a>
      ))}
    </>
  );
}

/** Sidebar file rows: click to view, icon to download. */
export function DocTreeItems() {
  return (
    <>
      {KEYS.map((k) => (
        <li key={k} className="tree-item file">
          <span className="tree-icon file-pdf">
            <FileIcon />
          </span>
          <a href={docUrl(k)} target="_blank" rel="noreferrer" title={`View ${documents[k].label} (${documents[k].detail})`}>
            {k}.pdf
          </a>
          <span className="tree-detail">{documents[k].detail}</span>
          <a
            href={docUrl(k)}
            download={documents[k].downloadName}
            className="tree-action"
            title={`Download ${documents[k].label}`}
            aria-label={`Download ${documents[k].label}`}
          >
            <DownloadIcon size={12} />
          </a>
        </li>
      ))}
    </>
  );
}

/** Activity-bar download button with a small menu for the resume and the CV. */
export function DocMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="doc-menu-wrap" ref={ref}>
      <button
        className={`activity-btn ${open ? "active" : ""}`}
        title="Download resume or CV"
        aria-label="Download resume or CV"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <DownloadIcon size={20} stroke={1.8} />
      </button>
      {open && (
        <div className="doc-menu" role="menu">
          <div className="doc-menu-title">Download</div>
          {KEYS.map((k) => (
            <div key={k} className="doc-menu-row">
              <a
                role="menuitem"
                href={docUrl(k)}
                download={documents[k].downloadName}
                onClick={() => setOpen(false)}
                className="doc-menu-main"
              >
                <DownloadIcon size={13} />
                <span>
                  {documents[k].label} <span className="doc-menu-detail">· {documents[k].detail}</span>
                  <span className="doc-menu-blurb">{documents[k].blurb}</span>
                </span>
              </a>
              <a href={docUrl(k)} target="_blank" rel="noreferrer" className="doc-menu-view" title="Open in a new tab">
                <ExternalIcon size={12} />
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
