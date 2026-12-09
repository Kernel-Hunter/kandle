import { describe, expect, it } from 'vitest';
import { MemoryStorage } from '../src/store/layout';
import { dismissWelcome, shouldShowWelcome } from '../src/ui/welcome';

describe('shouldShowWelcome', () => {
  it('shows on a first visit and not again once dismissed', () => {
    const storage = new MemoryStorage();
    expect(shouldShowWelcome(storage, { linked: false, layoutSaved: false })).toBe(true);
    dismissWelcome(storage);
    expect(shouldShowWelcome(storage, { linked: false, layoutSaved: false })).toBe(false);
  });

  it('stays away for people who opened a link or already have a saved chart', () => {
    const storage = new MemoryStorage();
    expect(shouldShowWelcome(storage, { linked: true, layoutSaved: false })).toBe(false);
    expect(shouldShowWelcome(storage, { linked: false, layoutSaved: true })).toBe(false);
  });

  it('does not throw when storage fails', () => {
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => undefined };
    expect(shouldShowWelcome(broken, { linked: false, layoutSaved: false })).toBe(false);
    expect(() => dismissWelcome(broken)).not.toThrow();
  });
});
