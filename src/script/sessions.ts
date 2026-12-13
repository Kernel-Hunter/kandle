/**
 * Session strings ("0930-1600:23456") and time zones for time() and input.session.
 *
 * A session is one or more HHMM-HHMM ranges separated by commas, then an optional ":" and
 * the days it applies to as digits 1 (Sunday) to 7 (Saturday). Without days it applies every
 * day; "24x7" is the whole week. A range includes its start and excludes its end. A range
 * that ends before it starts runs over midnight and belongs to the day it ends on, so
 * "2000-0400:23456" is Monday 20:00 the day before until Monday 04:00. No holiday calendars.
 */
export interface Session {
  /** Minutes since midnight; `end` is 1440 for "2400". */
  ranges: Array<{ start: number; end: number }>;
  /** Index 1 (Sunday) to 7 (Saturday). */
  days: boolean[];
}

export interface Zone {
  /** Fixed offset in minutes, or null when `name` is an IANA zone. */
  fixed: number | null;
  name: string;
}

const MINUTE = 60_000;
const DAY = 1440;

function parseClock(text: string): number | null {
  const m = /^(\d{2})(\d{2})$/.exec(text);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (min > 59 || h > 24 || (h === 24 && min !== 0)) return null;
  return h * 60 + min;
}

/** Null when the text is not a session string. */
export function parseSession(text: string): Session | null {
  const t = text.trim();
  if (t.toLowerCase() === '24x7') return { ranges: [{ start: 0, end: 0 }], days: [false, true, true, true, true, true, true, true] };
  const [hours, daysText, ...rest] = t.split(':');
  if (rest.length > 0 || !hours) return null;
  const ranges: Session['ranges'] = [];
  for (const part of hours.split(',')) {
    const m = /^(\d{4})-(\d{4})$/.exec(part.trim());
    if (!m) return null;
    const start = parseClock(m[1]);
    const end = parseClock(m[2]);
    if (start === null || end === null) return null;
    ranges.push({ start: start % DAY, end: end === DAY ? DAY : end });
  }
  const days = new Array<boolean>(8).fill(false);
  if (daysText === undefined) {
    days.fill(true, 1);
  } else {
    if (!/^[1-7]+$/.test(daysText)) return null;
    for (const d of daysText) days[Number(d)] = true;
  }
  return { ranges, days };
}

const IANA_CACHE = new Map<string, Intl.DateTimeFormat | null>();

function formatter(name: string): Intl.DateTimeFormat | null {
  let f = IANA_CACHE.get(name);
  if (f === undefined) {
    try {
      f = new Intl.DateTimeFormat('en-US', { timeZone: name, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    } catch {
      f = null;
    }
    IANA_CACHE.set(name, f);
  }
  return f;
}

/** "UTC", "GMT+5:30", "UTC-5" or an IANA name such as "America/New_York"; empty means UTC. Null for anything else. */
export function parseZone(text: string | null | undefined): Zone | null {
  const t = (text ?? '').trim();
  if (t === '') return { fixed: 0, name: 'UTC' };
  const m = /^(?:UTC|GMT)(?:([+-])(\d{1,2})(?::?(\d{2}))?)?$/i.exec(t);
  if (m) {
    if (!m[1]) return { fixed: 0, name: 'UTC' };
    const h = Number(m[2]);
    const min = m[3] ? Number(m[3]) : 0;
    if (h > 14 || min > 59) return null;
    return { fixed: (m[1] === '-' ? -1 : 1) * (h * 60 + min), name: t };
  }
  return formatter(t) ? { fixed: null, name: t } : null;
}

const OFFSETS = new Map<string, number>();
const BUCKET = 30 * MINUTE;

/** Minutes the zone is ahead of UTC at `ms`. IANA offsets are cached per half hour. */
export function zoneOffsetMinutes(zone: Zone, ms: number): number {
  if (zone.fixed !== null) return zone.fixed;
  const bucket = Math.floor(ms / BUCKET);
  const key = `${zone.name}|${bucket}`;
  let off = OFFSETS.get(key);
  if (off === undefined) {
    const parts = formatter(zone.name)!.formatToParts(bucket * BUCKET);
    const p: Record<string, number> = {};
    for (const part of parts) if (part.type !== 'literal') p[part.type] = Number(part.value);
    const local = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    off = Math.round((local - bucket * BUCKET) / MINUTE);
    if (OFFSETS.size > 20_000) OFFSETS.clear();
    OFFSETS.set(key, off);
  }
  return off;
}

/** Whether the bar opening at `ms` (UTC milliseconds) falls inside the session in `zone`. */
export function inSession(session: Session, zone: Zone, ms: number): boolean {
  const local = ms + zoneOffsetMinutes(zone, ms) * MINUTE;
  const minute = Math.floor(local / MINUTE);
  const t = ((minute % DAY) + DAY) % DAY;
  const weekday = new Date(local).getUTCDay() + 1; // 1 = Sunday
  const next = (weekday % 7) + 1;
  for (const { start, end } of session.ranges) {
    if (start === end || (start === 0 && end === DAY)) {
      // A whole day, such as 0000-0000 or 0000-2400.
      if (session.days[weekday]) return true;
    } else if (start < end) {
      if (t >= start && t < end && session.days[weekday]) return true;
    } else if (t >= start ? session.days[next] : t < end && session.days[weekday]) {
      return true;
    }
  }
  return false;
}
