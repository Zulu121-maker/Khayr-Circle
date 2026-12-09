/** ISO day for the next named weekday, independent of when a demo is reset. */
export function nextWeekday(weekday: number, from = new Date(), minimumDays = 1): string {
  const d = new Date(from);
  let days = (weekday - d.getUTCDay() + 7) % 7 || 7;
  while (days < minimumDays) days += 7;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Convert a Toronto wall-clock appointment without assuming a fixed DST offset. */
export function torontoTimestamp(day: string, time: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  const target = Date.UTC(y, m - 1, d, h, min);
  let instant = target;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  for (let i = 0; i < 3; i++) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(instant)).map(p => [p.type, p.value]));
    const displayed = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
    instant += target - displayed;
  }
  if (!Number.isFinite(instant)) throw new Error('Invalid demonstration date/time');
  return new Date(instant).toISOString();
}
