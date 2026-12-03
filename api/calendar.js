import ical from "node-ical";
import { checkPasscode } from "../lib/auth.js";

const DAY = 86400000;

// Reads a calendar's secret iCal address and returns the events on one local day.
// Body: { url, date: "YYYY-MM-DD", tzOffset: minutes, as from Date#getTimezoneOffset() }
export default async function handler(req, res) {
  if (!checkPasscode(req, res)) return;
  const { url, date, tzOffset } = req.body || {};

  let target;
  try {
    target = new URL(String(url || "").replace(/^webcal:/i, "https:"));
  } catch {
    return res.status(400).json({ error: "That calendar address is not a valid link." });
  }
  if (target.protocol !== "https:") {
    return res.status(400).json({ error: "The calendar address must start with https://" });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) {
    return res.status(400).json({ error: "Missing date." });
  }

  let text;
  try {
    const r = await fetch(target, { redirect: "follow", signal: AbortSignal.timeout(10000) });
    if (!r.ok) {
      return res.status(502).json({ error: `Your calendar answered with an error (${r.status}). Check the address in Settings.` });
    }
    text = await r.text();
  } catch {
    return res.status(502).json({ error: "Could not reach your calendar. Check the address in Settings." });
  }
  if (!text.includes("BEGIN:VCALENDAR")) {
    return res.status(502).json({ error: "That address did not return a calendar. Use the secret address in iCal format." });
  }

  const [y, m, d] = date.split("-").map(Number);
  const start = Date.UTC(y, m - 1, d) + (Number(tzOffset) || 0) * 60000;
  const end = start + DAY;
  const events = eventsBetween(ical.sync.parseICS(text), start, end);
  return res.status(200).json({ events });
}

export function eventsBetween(data, start, end) {
  const out = [];
  for (const ev of Object.values(data)) {
    if (!ev || ev.type !== "VEVENT" || !ev.start) continue;
    if (String(ev.status || "").toUpperCase() === "CANCELLED") continue;
    const allDay = ev.datetype === "date";
    const dur = (ev.end ? +ev.end : +ev.start + (allDay ? DAY : 0)) - +ev.start;

    if (ev.rrule) {
      const excluded = new Set(Object.values(ev.exdate || {}).map((x) => +new Date(x)));
      const overrides = ev.recurrences || {};
      for (const occ of ev.rrule.between(new Date(start - dur), new Date(end), true)) {
        if (excluded.has(+occ)) continue;
        const o = overrides[occ.toISOString().slice(0, 10)];
        if (o) continue; // a moved or edited occurrence; added below on its own date
        push(out, ev.summary, +occ, +occ + dur, allDay, start, end);
      }
      for (const o of Object.values(overrides)) {
        if (o && o.start && String(o.status || "").toUpperCase() !== "CANCELLED") {
          push(out, o.summary || ev.summary, +o.start, o.end ? +o.end : +o.start + dur, allDay, start, end);
        }
      }
    } else {
      push(out, ev.summary, +ev.start, +ev.start + dur, allDay, start, end);
    }
  }
  return out.sort((a, b) => (a.start < b.start ? -1 : 1));
}

function push(out, title, s, e, allDay, start, end) {
  if (e <= start || s >= end) return;
  const name = typeof title === "object" && title ? title.val : title;
  out.push({ title: String(name || "Busy"), start: new Date(s).toISOString(), end: new Date(e).toISOString(), allDay });
}
