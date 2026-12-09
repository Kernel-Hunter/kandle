import { describe, expect, it } from 'vitest';
import { MemoryStorage } from '../src/store/layout';
import { ACTIVE_MS_NEEDED, MIN_ACTIVE_MS, SNOOZE_MS, SNOOZE_VISITS, StarTracker } from '../src/ui/starPrompt';

const visit = (storage: MemoryStorage) => {
  const t = new StarTracker(storage);
  t.recordVisit();
  return t;
};

describe('StarTracker', () => {
  it('is not due on a first load, nor with a little use on the first visit', () => {
    const t = visit(new MemoryStorage());
    expect(t.due()).toBe(false);
    t.addActive(ACTIVE_MS_NEEDED - 30_000, true);
    expect(t.due()).toBe(false);
  });

  it('is due after about a minute of active use', () => {
    const t = visit(new MemoryStorage());
    t.addActive(ACTIVE_MS_NEEDED - 1000, true);
    expect(t.due()).toBe(false);
    t.addActive(1000, true);
    expect(t.due()).toBe(true);
  });

  it('ignores idle time', () => {
    const t = visit(new MemoryStorage());
    t.addActive(ACTIVE_MS_NEEDED * 2, false);
    expect(t.due()).toBe(false);
  });

  it('is due on the third visit, but only after a few seconds of use, never on load', () => {
    const storage = new MemoryStorage();
    visit(storage);
    visit(storage);
    const third = visit(storage);
    expect(third.due()).toBe(false);
    third.addActive(MIN_ACTIVE_MS, true);
    expect(third.due()).toBe(true);
  });

  it('keeps counting across visits through storage', () => {
    const storage = new MemoryStorage();
    const a = visit(storage);
    a.addActive(40_000, true);
    const b = visit(storage);
    b.addActive(20_000, true);
    expect(b.due()).toBe(true);
  });

  it('never comes back once finished, in this or a later visit', () => {
    const storage = new MemoryStorage();
    const t = visit(storage);
    t.addActive(ACTIVE_MS_NEEDED, true);
    expect(t.due()).toBe(true);
    t.finish();
    expect(t.due()).toBe(false);
    const later = visit(storage);
    later.addActive(ACTIVE_MS_NEEDED * 3, true);
    expect(later.done).toBe(true);
    expect(later.due()).toBe(false);
  });

  describe('remind me later', () => {
    const DAY = 24 * 60 * 60 * 1000;
    const snoozed = (storage: MemoryStorage, now = 1_000_000) => {
      const t = visit(storage);
      t.addActive(ACTIVE_MS_NEEDED, true);
      expect(t.due(now)).toBe(true);
      t.snooze(now);
      return t;
    };

    it('hides the prompt for the rest of this visit', () => {
      const t = snoozed(new MemoryStorage());
      expect(t.snoozed).toBe(true);
      expect(t.done).toBe(false);
      expect(t.due(1_000_000)).toBe(false);
    });

    it('comes back after the next three visits', () => {
      const storage = new MemoryStorage();
      snoozed(storage);
      for (let i = 1; i < SNOOZE_VISITS; i++) expect(visit(storage).due(1_000_000)).toBe(false);
      expect(visit(storage).due(1_000_000)).toBe(true);
    });

    it('comes back after three days of calendar time, whichever is first', () => {
      const storage = new MemoryStorage();
      snoozed(storage, 1_000_000);
      const next = visit(storage);
      expect(next.due(1_000_000 + SNOOZE_MS - 1)).toBe(false);
      expect(next.due(1_000_000 + 3 * DAY)).toBe(true);
    });

    it('is put off only once: the second snooze ends it for good', () => {
      const storage = new MemoryStorage();
      snoozed(storage);
      const back = visit(storage);
      expect(back.due(1_000_000 + 4 * DAY)).toBe(true);
      back.snooze(1_000_000 + 4 * DAY);
      expect(back.done).toBe(true);
      expect(back.due(1_000_000 + 30 * DAY)).toBe(false);
      expect(visit(storage).due(1_000_000 + 30 * DAY)).toBe(false);
    });

    it('is ended by finish even while snoozed', () => {
      const storage = new MemoryStorage();
      snoozed(storage);
      const back = visit(storage);
      back.finish();
      expect(back.due(1_000_000 + 30 * DAY)).toBe(false);
    });

    it('survives a reload through the same storage record', () => {
      const storage = new MemoryStorage();
      snoozed(storage);
      const saved = JSON.parse(storage.getItem('kandle:star') ?? '{}');
      expect(saved).toMatchObject({ snoozes: 1, done: false });
      expect(new StarTracker(storage).snoozed).toBe(true);
    });

    it('treats a damaged snooze record as not snoozed', () => {
      const bad = new MemoryStorage();
      bad.setItem('kandle:star', '{"visits":1,"activeMs":0,"snoozes":"x","snoozeVisit":-3,"snoozeAt":"later"}');
      expect(new StarTracker(bad).snoozed).toBe(false);
    });
  });

  it('copes with a damaged record and blocked storage', () => {
    const bad = new MemoryStorage();
    bad.setItem('kandle:star', '{"visits":"x","activeMs":-5,"done":"yes"}');
    expect(visit(bad).due()).toBe(false);
    const blocked = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => undefined };
    const t = new StarTracker(blocked);
    expect(() => { t.recordVisit(); t.addActive(1000, true); t.finish(); }).not.toThrow();
  });
});
