// Shared setup for the end-to-end tests.
// - Every test fails on an uncaught error or console error in the page.
// - open() loads the app with ?e2e, which turns on a small answer hook (localhost only, see app.js).
// - seed() builds a saved profile in Node, using the app's own sanitise() so it is always valid.
import { test as base, expect } from '@playwright/test';
import { SKILLS, UNITS } from '../../js/skills.js';

export { expect, SKILLS, UNITS };
export const KEY = 'mathu.profile.v1';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { sanitise } = await import('../../js/store.js');

export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Pacific/Auckland' });

// A profile that has finished onboarding. Pass fields to override.
export function seed(over = {}) {
  return sanitise({ version: 1, name: 'Ana', placementDone: true, settings: { sound: false }, ...over });
}

// Skills with stars, e.g. learned(SKILLS.slice(0, 3), 2, '2026-01-01').
export function learned(list, level = 1, due = null) {
  return Object.fromEntries(list.map((s) => [s.id, { level, attempts: 8, correct: 8, recent: [1, 1, 1, 1, 1, 1, 1, 1], due }]));
}

export const test = base.extend({
  page: async ({ page }, use, info) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await use(page);
    expect(errors, `errors in the page during "${info.title}"`).toEqual([]);
  },
});

// Load the app, optionally with a saved profile. The profile is written once, before the first load,
// so later reloads see what the app itself saved.
export async function open(page, profile = null) {
  if (profile) {
    await page.addInitScript(([key, data]) => {
      if (!sessionStorage.getItem('seeded')) { localStorage.setItem(key, data); sessionStorage.setItem('seeded', '1'); }
    }, [KEY, JSON.stringify(profile)]);
  }
  await page.goto('./?e2e');
}

export const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);

// Answer the question on screen (right or wrong) and press Continue on the feedback.
export async function answer(page, right = true) {
  const how = await page.evaluate((r) => (r ? window.__mikumath.solve() : window.__mikumath.wrong()), right);
  expect(how, 'the hook found a way to answer').toBeTruthy();
  if ('choice' in how) {
    await page.locator('.choice').nth(how.choice).click();
  } else {
    expect(how.input, `an input for: ${JSON.stringify(await page.evaluate(() => window.__mikumath.question()?.big))}`).toBeTruthy();
    for (const ch of how.input) await page.locator(`.key[data-key="${ch}"]`).click();
  }
  await page.locator('#check').click();
  await expect(page.locator('.lesson-foot')).toHaveClass(right ? /good/ : /bad/);
  await page.locator('#cont').click();
}

// Answer until the results screen. wrongAt: indexes of questions to get wrong (first tries only).
export async function finishLesson(page, { wrongAt = [] } = {}) {
  for (let i = 0; i < 60; i++) {
    if (await page.locator('.results').isVisible()) return;
    const retry = await page.evaluate(() => !!window.__mikumath.question()?.retry);
    await answer(page, retry || !wrongAt.includes(i));
  }
  throw new Error('the lesson never finished');
}

// No sideways scrolling: everything fits the screen width.
export async function fitsWidth(page) {
  const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(scroll, 'page is no wider than the screen').toBeLessThanOrEqual(width);
}
