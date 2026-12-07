import type { PledgeRow } from "@workspace/db";

type Schedule = Pick<PledgeRow, "startsOn" | "frequency" | "endsOn">;
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export function monthAt(anchor: string, offset: number) {
  const [year, month, day] = anchor.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 + offset, 1, 12));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0, 12)).getUTCDate();
  first.setUTCDate(Math.min(day, lastDay));
  return first.toISOString().slice(0, 10);
}
const monthOffset = (anchor: string, day: string) => (Number(day.slice(0, 4)) - Number(anchor.slice(0, 4))) * 12 + Number(day.slice(5, 7)) - Number(anchor.slice(5, 7));
export function nextStart(p: Schedule, start: string): string | null {
  if (p.frequency === "One-time") return null;
  return p.frequency === "Weekly" ? addDays(start, 7) : monthAt(p.startsOn, monthOffset(p.startsOn, start) + 1);
}
export function currentStart(p: Schedule, day: string) {
  if (day <= p.startsOn || p.frequency === "One-time") return p.startsOn;
  if (p.frequency === "Weekly") {
    const days = Math.floor((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${p.startsOn}T12:00:00Z`)) / 86400000);
    return addDays(p.startsOn, Math.floor(days / 7) * 7);
  }
  const offset = monthOffset(p.startsOn, day);
  const candidate = monthAt(p.startsOn, offset);
  return candidate > day ? monthAt(p.startsOn, offset - 1) : candidate;
}
export function periodEnd(p: Schedule, start: string) {
  const next = nextStart(p, start);
  const end = next ? addDays(next, -1) : null;
  return p.endsOn && (!end || p.endsOn < end) ? p.endsOn : end;
}
