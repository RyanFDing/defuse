// A calendar file for the final plan. Times are Berkeley local time.

const VTIMEZONE = [
  "BEGIN:VTIMEZONE", "TZID:America/Los_Angeles",
  "BEGIN:DAYLIGHT", "TZOFFSETFROM:-0800", "TZOFFSETTO:-0700", "TZNAME:PDT", "DTSTART:19700308T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU", "END:DAYLIGHT",
  "BEGIN:STANDARD", "TZOFFSETFROM:-0700", "TZOFFSETTO:-0800", "TZNAME:PST", "DTSTART:19701101T020000", "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU", "END:STANDARD",
  "END:VTIMEZONE",
];

function escapeText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");
}

// Lines over 75 octets are folded (RFC 5545 3.1). shortcut: folds by UTF-16 units, not bytes; fine for short titles, upgrade if titles get long with many non-ASCII characters.
function fold(line: string): string {
  const out: string[] = [];
  for (let i = 0; i < line.length; i += 70) out.push((i ? " " : "") + line.slice(i, i + 70));
  return out.join("\r\n");
}

const stamp = (day: string, hour: number) => {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCHours(hour);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}0000`;
};

export function makeIcs(ev: { uid: string; title: string; location: string; day: string; start: number; end: number; now?: Date }): string {
  const now = (ev.now ?? new Date()).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Defuse//Plan//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    ...VTIMEZONE,
    "BEGIN:VEVENT",
    `UID:${ev.uid}@defuse`,
    `DTSTAMP:${now}`,
    `DTSTART;TZID=America/Los_Angeles:${stamp(ev.day, ev.start)}`,
    `DTEND;TZID=America/Los_Angeles:${stamp(ev.day, ev.end)}`,
    `SUMMARY:${escapeText(ev.title)}`,
    `LOCATION:${escapeText(ev.location)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
