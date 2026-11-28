export const BASE = import.meta.env.BASE_URL;

export function link(hash: string): string {
  return `${location.origin}${BASE}#${hash}`;
}

/** The group link for the chat. With a backend it's the backend's /p/ page, which gives each plan its own preview
 * (title and days) and then opens the plan here; in sample mode it's this page's own link. */
export function shareLink(groupKey: string, sample: boolean): string {
  const cloud = (import.meta.env.PUBLIC_CONVEX_URL as string | undefined)?.trim() ?? "";
  return !sample && /\.convex\.cloud\/?$/.test(cloud) ? `${cloud.replace(/\.convex\.cloud\/?$/, ".convex.site")}/p/${groupKey}` : link(`/g/${groupKey}`);
}

/** What the organiser pastes: a line in their own voice, so they don't look odd posting a bare link (PRO-BAR). */
export function shareMessage(title: string, url: string): string {
  return `made a quick plan for ${title}, add your times + anything to plan around (the group doesn't see your answers), takes a min → ${url}`;
}

/** After the plan is locked: where and when, for the organiser to paste (0700-review M3). Only what the group page already shows. */
export function finalMessage(title: string, place: string | null, when: string | null, url: string): string {
  return `${title} is set: ${[place ?? "place to be decided", when ?? "time to be decided"].join(", ")}. add it to your calendar → ${url}`;
}

export async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers: a hidden textarea and execCommand.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

export function download(filename: string, text: string, type: string) {
  const a = document.createElement("a");
  a.href = `data:${type};charset=utf-8,` + encodeURIComponent(text);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
