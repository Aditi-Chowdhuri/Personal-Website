import React from "react";

type IconProps = { size?: number; stroke?: number };

function svgProps(size: number, stroke: number) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none" as const,
    stroke: "currentColor",
    strokeWidth: stroke
  };
}

export function UserIcon({ size = 22, stroke = 1.8 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
    </svg>
  );
}

export function BriefcaseIcon({ size = 22, stroke = 1.8 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <rect x="2" y="7" width="20" height="14" rx="2" />
      <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
    </svg>
  );
}

export function CodeIcon({ size = 22, stroke = 1.8 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <polyline points="16 18 22 12 16 6" />
      <polyline points="8 6 2 12 8 18" />
    </svg>
  );
}

export function ScholarIcon({ size = 20, stroke = 1.8 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
      <path d="M6 12v5c3 3 9 3 12 0v-5" />
    </svg>
  );
}

// Open book: used for the Research tab and paper cards, so it never collides
// with the Google Scholar brand mark used for the external profile link.
export function BookIcon({ size = 20, stroke = 1.8 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z" />
      <path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" />
    </svg>
  );
}

// Google Scholar brand mark (Simple Icons, CC0), for links to the Scholar profile.
export function GoogleScholarIcon({ size = 20 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M5.242 13.769L0 9.5 12 0l12 9.5-5.242 4.269C17.548 11.249 14.978 9.5 12 9.5c-2.977 0-5.548 1.748-6.758 4.269zM12 10a7 7 0 1 0 0 14 7 7 0 0 0 0-14z" />
    </svg>
  );
}

export function SparkleIcon({ size = 16, stroke = 1.8 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)} strokeLinejoin="round">
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
    </svg>
  );
}

export function DownloadIcon({ size = 13, stroke = 2 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

export function TerminalIcon({ size = 12, stroke = 2 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" y1="19" x2="20" y2="19" />
    </svg>
  );
}

export function SearchIcon({ size = 12, stroke = 2 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

export function MailIcon({ size = 13, stroke = 2 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <polyline points="22,6 12,13 2,6" />
    </svg>
  );
}

export function PhoneIcon({ size = 13, stroke = 2 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

export function PinIcon({ size = 13, stroke = 2 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
      <circle cx="12" cy="9" r="2.5" />
    </svg>
  );
}

export function FileIcon({ size = 13, stroke = 2, className }: IconProps & { className?: string }) {
  return (
    <svg {...svgProps(size, stroke)} className={className}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  );
}

export function ExternalIcon({ size = 13, stroke = 2 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

export function ArrowRightIcon({ size = 13, stroke = 2 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

export function BrainIcon({ size = 18, stroke = 1.8 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96-.46 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3l.14-.02A2.5 2.5 0 0 1 9.5 2" />
    </svg>
  );
}

export function DatabaseIcon({ size = 18, stroke = 1.8 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
    </svg>
  );
}

export function CloudIcon({ size = 18, stroke = 1.8 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />
    </svg>
  );
}

export function ShieldIcon({ size = 18, stroke = 1.8 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

export function ChartIcon({ size = 18, stroke = 1.8 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  );
}

export function PencilIcon({ size = 18, stroke = 1.8 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  );
}

export function CpuIcon({ size = 18, stroke = 1.8 }: IconProps) {
  return (
    <svg {...svgProps(size, stroke)}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <line x1="9" y1="2" x2="9" y2="4" />
      <line x1="15" y1="2" x2="15" y2="4" />
      <line x1="9" y1="20" x2="9" y2="22" />
      <line x1="15" y1="20" x2="15" y2="22" />
      <line x1="20" y1="9" x2="22" y2="9" />
      <line x1="20" y1="14" x2="22" y2="14" />
      <line x1="2" y1="9" x2="4" y2="9" />
      <line x1="2" y1="14" x2="4" y2="14" />
    </svg>
  );
}

export function GitHubIcon({ size = 20 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

export function LinkedInIcon({ size = 20 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  );
}

export type ProjectIconKey = "brain" | "chart" | "shield" | "code" | "pencil" | "cpu";
export type FocusIconKey = "code" | "brain" | "database" | "cloud";

export function ProjectIcon({ name, size = 15 }: { name: ProjectIconKey; size?: number }) {
  const map: Record<ProjectIconKey, React.ReactElement> = {
    brain: <BrainIcon size={size} stroke={2} />,
    chart: <ChartIcon size={size} stroke={2} />,
    shield: <ShieldIcon size={size} stroke={2} />,
    code: <CodeIcon size={size} stroke={2} />,
    pencil: <PencilIcon size={size} stroke={2} />,
    cpu: <CpuIcon size={size} stroke={2} />
  };
  return map[name];
}

export function FocusIcon({ name, size = 18 }: { name: FocusIconKey; size?: number }) {
  const map: Record<FocusIconKey, React.ReactElement> = {
    code: <CodeIcon size={size} stroke={1.8} />,
    brain: <BrainIcon size={size} />,
    database: <DatabaseIcon size={size} />,
    cloud: <CloudIcon size={size} />
  };
  return map[name];
}
