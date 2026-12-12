// Test environment for running the app's logic modules in Node.
// Provides an in-memory localStorage and helpers to start each test from a clean profile.

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => mem.clear(),
};

export const store = await import('../../js/store.js');
export const KEY = 'mathu.profile.v1';

// A brand-new profile, as if she had just typed her name on the welcome screen.
export function fresh(name = 'Tester') {
  localStorage.clear();
  store.reset();
  return store.create(name);
}

// Freeze "now" for one test. Pass a local date-time string, e.g. '2026-12-12T10:00'.
// Only Date is faked; timers keep running normally.
export function at(t, when) {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(when) });
  return (next) => t.mock.timers.setTime(new Date(next).getTime());
}
