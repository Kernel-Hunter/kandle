import { describe, expect, it } from 'vitest';
import { MemoryStorage } from '../src/store/layout';
import { ACTIVE_MS_NEEDED, MIN_ACTIVE_MS, StarTracker } from '../src/ui/starPrompt';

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

  it('copes with a damaged record and blocked storage', () => {
    const bad = new MemoryStorage();
    bad.setItem('kandle:star', '{"visits":"x","activeMs":-5,"done":"yes"}');
    expect(visit(bad).due()).toBe(false);
    const blocked = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => undefined };
    const t = new StarTracker(blocked);
    expect(() => { t.recordVisit(); t.addActive(1000, true); t.finish(); }).not.toThrow();
  });
});
