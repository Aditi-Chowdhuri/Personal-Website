// Questions behind the "Ask about this" buttons on role and project cards.
// scripts/eval-rag.ts checks that every one of them retrieves the right card.
import type { Project, TimelineEntry } from "../data/content";

/** "EXL (ExlService.com, LLC) · Insurance · ..." -> "EXL"; "ARISE Lab, Columbia University" -> "ARISE Lab". */
export function shortOrgName(org: string): string {
  return org.split("·")[0].replace(/\s*\(.*?\)/g, "").split(",")[0].trim();
}

export function roleQuestion(item: TimelineEntry): string {
  const org = shortOrgName(item.org);
  switch (item.badge.label) {
    case "Education":
      return `What did she study at ${org}?`;
    case "Teaching":
      return `What did she teach at ${org}?`;
    case "Research":
      return `What research did she do at ${org}?`;
    default:
      return `What did she do at ${org}?`;
  }
}

export function projectQuestion(p: Project): string {
  return `Tell me about her ${p.name} project`;
}
