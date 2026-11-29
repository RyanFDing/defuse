// The link a group chat shows a preview for (PRO-BAR step 3, M5). GitHub Pages can't render per-plan tags and the site's
// routes are hash routes, so the backend serves a tiny page at /p/<groupKey> with this plan's title and days, then sends
// the browser to the real page. Only the group key is in the path: member and organiser keys never are.
import { dayLabel } from "./engine";

export interface PreviewPlan { title: string; days: string[]; locked?: boolean }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function dayRange(days: string[]): string {
  const d = [...days].sort();
  if (!d.length) return "";
  if (d.length === 1) return dayLabel(d[0]);
  // A range only when the days run on; otherwise list them, so two days a week apart don't read as a week (FINAL-REVIEW m11).
  const next = (a: string, b: string) => Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z") === 86400000;
  return d.every((x, i) => i === 0 || next(d[i - 1], x)) ? `${dayLabel(d[0])} – ${dayLabel(d[d.length - 1])}` : d.map(dayLabel).join(" / ");
}

/** No organiser name, no "answer privately" as the headline (PRO-BAR M5). */
export function previewTags(p: PreviewPlan | null): { title: string; description: string } {
  return p
    ? { title: `${p.title} · ${dayRange(p.days)}`, description: p.locked ? "The plan is set. Open it to see the place and the time, and add it to your calendar." : "Add your free times and anything to plan around. Takes about a minute." }
    : { title: "Defuse", description: "This plan has ended, or the link is incomplete." };
}

export function previewHtml(siteUrl: string, groupKey: string, p: PreviewPlan | null): string {
  const t = previewTags(p);
  const to = `${siteUrl.replace(/\/?$/, "/")}#/g/${groupKey}`;
  const image = `${siteUrl.replace(/\/?$/, "/")}og.png`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.description)}">
<meta property="og:title" content="${esc(t.title)}">
<meta property="og:description" content="${esc(t.description)}">
<meta property="og:site_name" content="Defuse">
<meta property="og:type" content="website">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="robots" content="noindex">
<meta name="referrer" content="no-referrer">
<meta http-equiv="refresh" content="0;url=${esc(to)}">
</head><body style="font-family:system-ui,sans-serif;padding:24px">
<p><a href="${esc(to)}">Open the plan</a></p>
<script>location.replace(${JSON.stringify(to).replace(/</g, "\\u003c")})</script>
</body></html>`;
}
