import { describe, expect, it } from 'vitest';
import { inSession, parseSession, parseZone, zoneOffsetMinutes } from '../../src/script/sessions';
import { run } from './fixtures';

const at = (y: number, mo: number, d: number, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi);
const ok = (spec: string, zone: string | null, t: number) => inSession(parseSession(spec)!, parseZone(zone)!, t);

describe('session strings', () => {
  it('parses ranges, days and shorthands', () => {
    expect(parseSession('0930-1600:23456')).not.toBeNull();
    expect(parseSession('0800-0900,1230-1630')).not.toBeNull();
    expect(parseSession('24x7')).not.toBeNull();
    for (const bad of ['', '0930', '0930-1660', '2500-0100', '0930-1600:0', '0930-1600:8', 'abc']) expect(parseSession(bad), bad).toBeNull();
  });

  it('includes the start and excludes the end, every day when no days are given', () => {
    // Mon 2026-03-09
    expect(ok('0930-1600', null, at(2026, 3, 9, 9, 30))).toBe(true);
    expect(ok('0930-1600', null, at(2026, 3, 9, 9, 29))).toBe(false);
    expect(ok('0930-1600', null, at(2026, 3, 9, 15, 59))).toBe(true);
    expect(ok('0930-1600', null, at(2026, 3, 9, 16, 0))).toBe(false);
  });

  it('numbers days from Sunday = 1', () => {
    const spec = '0000-2400:23456';
    expect(ok(spec, null, at(2026, 3, 8, 12))).toBe(false); // Sunday
    expect(ok(spec, null, at(2026, 3, 9, 12))).toBe(true); // Monday
    expect(ok(spec, null, at(2026, 3, 14, 12))).toBe(false); // Saturday
    expect(ok('0000-0000', null, at(2026, 3, 8, 3))).toBe(true);
  });

  it('handles several ranges', () => {
    const spec = '0800-0900,1230-1630';
    expect(ok(spec, null, at(2026, 3, 9, 8, 30))).toBe(true);
    expect(ok(spec, null, at(2026, 3, 9, 10))).toBe(false);
    expect(ok(spec, null, at(2026, 3, 9, 12, 30))).toBe(true);
  });

  it('assigns an overnight session to the day it ends', () => {
    // "2000-0400:23456": Monday's session starts Sunday 20:00 and ends Monday 04:00.
    const spec = '2000-0400:23456';
    expect(ok(spec, null, at(2026, 3, 8, 21))).toBe(true); // Sunday 21:00 belongs to Monday
    expect(ok(spec, null, at(2026, 3, 9, 3))).toBe(true); // Monday 03:00
    expect(ok(spec, null, at(2026, 3, 9, 21))).toBe(true); // Monday 21:00 belongs to Tuesday
    expect(ok(spec, null, at(2026, 3, 13, 21))).toBe(false); // Friday 21:00 belongs to Saturday
    expect(ok(spec, null, at(2026, 3, 14, 3))).toBe(false); // Saturday 03:00 (Saturday is not listed)
    expect(ok(spec, null, at(2026, 3, 9, 10))).toBe(false);
  });
});

describe('time zones', () => {
  it('follows daylight saving time for IANA names', () => {
    const ny = parseZone('America/New_York')!;
    expect(zoneOffsetMinutes(ny, at(2026, 3, 6, 12))).toBe(-300);
    expect(zoneOffsetMinutes(ny, at(2026, 3, 9, 12))).toBe(-240);
    const spec = '0930-1600:23456';
    expect(ok(spec, 'America/New_York', at(2026, 3, 6, 14, 30))).toBe(true); // 09:30 EST
    expect(ok(spec, 'America/New_York', at(2026, 3, 6, 14, 29))).toBe(false);
    expect(ok(spec, 'America/New_York', at(2026, 3, 9, 13, 30))).toBe(true); // 09:30 EDT
    expect(ok(spec, 'America/New_York', at(2026, 3, 9, 13, 29))).toBe(false);
  });

  it('accepts GMT and UTC offsets and rejects unknown names', () => {
    expect(zoneOffsetMinutes(parseZone('GMT+5:30')!, 0)).toBe(330);
    expect(zoneOffsetMinutes(parseZone('UTC-5')!, 0)).toBe(-300);
    expect(zoneOffsetMinutes(parseZone('UTC')!, 0)).toBe(0);
    expect(parseZone(null)).not.toBeNull();
    expect(parseZone('Mars/Base')).toBeNull();
  });
});

describe('time() and input.session in scripts', () => {
  const hourOf = (ms: number) => new Date(ms).getUTCHours();

  it('returns the bar time inside the session and na outside', () => {
    const e = run('indicator("s")\nplot(time("60", "0900-1200"))\nplot(time)');
    const [t, bar] = e.outputs.plots;
    let inside = 0;
    for (let i = 0; i < e.barCount; i++) {
      if (hourOf(bar.values[i]) >= 9 && hourOf(bar.values[i]) < 12) {
        expect(t.values[i]).toBe(bar.values[i]);
        inside++;
      } else {
        expect(t.values[i]).toBeNaN();
      }
    }
    expect(inside).toBeGreaterThan(10);
  });

  it('applies the time zone and keeps bare time and time[1] as the variable', () => {
    const e = run('indicator("s")\nplot(time("60", "0000-0100", "UTC+1") ? 1 : 0)\nplot(time[1])');
    const [flag, prev] = e.outputs.plots;
    // 00:00 UTC+1 is 23:00 UTC; plot 2 holds the previous bar's open time.
    for (let i = 1; i < e.barCount; i++) expect(flag.values[i]).toBe(hourOf(prev.values[i] + 3_600_000) === 23 ? 1 : 0);
  });

  it('returns the open of the larger bar for a higher timeframe', () => {
    const e = run('indicator("s")\nplot(time("D"))');
    for (let i = 0; i < e.barCount; i++) expect(e.outputs.plots[0].values[i] % 86_400_000).toBe(0);
  });

  it('reads input.session and reports bad values', () => {
    const e = run('indicator("s")\ns = input.session("0930-1600", "Hours")\nplot(time("60", s) ? 1 : 0)');
    expect(e.inputs[0]).toMatchObject({ type: 'session', defval: '0930-1600' });
    expect(() => run('indicator("s")\ninput.session("nope")')).toThrow(/session/i);
    expect(() => run('indicator("s")\nplot(time("60", "nope"))')).toThrow(/not a session/);
    expect(() => run('indicator("s")\nplot(time("60", "0900-1000", "Mars/Base"))')).toThrow(/Unknown time zone/);
  });
});
