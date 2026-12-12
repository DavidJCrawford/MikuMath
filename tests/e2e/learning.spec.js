// The core loop: first visit, placement, lessons, review, warm-up, and progress surviving a reload.
import { test, expect, open, seed, learned, saved, answer, finishLesson, fitsWidth, SKILLS, today } from './fixtures.js';

test('first visit: name, goal, skip placement, land on Learn', async ({ page }) => {
  await open(page);
  await expect(page.locator('h1')).toContainText('Welcome to MikuMath');
  await fitsWidth(page);
  await page.locator('#nm').fill('Ana');
  await page.locator('#goal button[data-v="30"]').click();
  await page.locator('#go').click();
  await expect(page.locator('.modal')).toContainText('Quick sound check?');
  await page.locator('[data-m=skip]').click();
  await expect(page.locator('.greet h2')).toHaveText('Hi Ana!');
  await expect(page.locator('.ring small')).toHaveText('of 30 XP');
  await expect(page.locator('.quest-title')).toHaveText(['Do a Fact warm-up', 'Finish 2 lessons', 'Finish a Review lesson']);
  await expect(page.locator('.upnext b')).toHaveText(SKILLS[0].title);
  await fitsWidth(page);
  const p = await saved(page);
  expect(p).toMatchObject({ name: 'Ana', dailyGoal: 30, placementDone: true });
});

test('placement: all right climbs to High School Ready', async ({ page }) => {
  test.slow(); // up to 30 questions: allow extra time on slower CI machines
  await open(page);
  await page.locator('#nm').fill('Ana');
  await page.locator('#go').click();
  await page.locator('[data-m=go]').click();
  await expect(page.locator('.qtag')).toContainText('Placement check · Level 0');
  await finishLesson(page);
  await expect(page.locator('.results')).toContainText('High School Ready');
  const p = await saved(page);
  expect(p.startUnit).toBe('y9');
  expect(p.placementDone).toBe(true);
  const tested = SKILLS.filter((s) => s.placement && s.unit === 'y5');
  for (const s of tested) expect(p.skills[s.id].level).toBe(2);
});

test('placement: missing most of a level stops there', async ({ page }) => {
  await open(page, seed({ placementDone: false }));
  await page.locator('.learn-place [data-act=placement]').click();
  await page.locator('[data-m=go]').click();
  await finishLesson(page, { wrongAt: [6, 7, 8, 9, 10] }); // pass Level 0, miss 5 of Level 1
  expect((await saved(page)).startUnit).toBe('y6');
});

test('a perfect skill lesson: star, XP, notes, quest progress, history', async ({ page }) => {
  await open(page, seed());
  await page.locator('.upnext').click();
  await expect(page.locator('.lcount')).toHaveText('1 / 8');
  await fitsWidth(page);
  await finishLesson(page);
  const res = page.locator('.results');
  await expect(res.locator('.res-hero')).toContainText('Perfect');
  await expect(res.locator('.res-hero')).toContainText(`${SKILLS[0].title} is now ⭐`);
  await expect(res.locator('.rstat').first()).toContainText('8/8');
  await fitsWidth(page);
  await page.locator('#done').click();
  const p = await saved(page);
  expect(p.skills[SKILLS[0].id].level).toBe(1);
  expect(p.lessons).toBe(1);
  expect(p.xp).toBeGreaterThanOrEqual(100);
  expect(p.history[0]).toMatchObject({ mode: 'skill', skill: SKILLS[0].id, correct: 8, total: 8 });
  expect(p.quests.list[1]).toMatchObject({ kind: 'lessons', progress: 1, done: false });
  // The next skill moves on.
  await expect(page.locator('.upnext b')).toHaveText(SKILLS[1].title);
});

test('a wrong answer shows the answer, and the skill comes back as "Try again"', async ({ page }) => {
  await open(page, seed());
  await page.locator('.upnext').click();
  await answer(page, false);
  const p = await saved(page);
  expect(p.skills[SKILLS[0].id]).toMatchObject({ attempts: 1, correct: 0 });
  await expect(page.locator('.lcount')).toHaveText('2 / 9');
  for (let i = 0; i < 7; i++) await answer(page, true);
  await expect(page.locator('.qhead .chip')).toHaveText('Try again');
});

test('the feedback footer explains a wrong answer', async ({ page }) => {
  await open(page, seed());
  await page.locator('.upnext').click();
  const how = await page.evaluate(() => window.__mikumath.wrong());
  if ('choice' in how) await page.locator('.choice').nth(how.choice).click();
  else for (const ch of how.input) await page.locator(`.key[data-key="${ch}"]`).click();
  await page.locator('#check').click();
  await expect(page.locator('.lesson-foot.bad .fb-answer')).toContainText('Answer:');
  await fitsWidth(page);
});

test('the physical keyboard works for typed answers (Chromebook)', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromebook', 'keyboard only');
  await open(page, seed());
  await page.locator('.upnext').click();
  for (let i = 0; i < 8; i++) {
    const how = await page.evaluate(() => window.__mikumath.solve());
    if ('choice' in how) await page.keyboard.press(String(how.choice + 1));
    else for (const ch of how.input) await page.keyboard.press(ch === '−' ? '-' : ch);
    await page.keyboard.press('Enter');
    await expect(page.locator('.lesson-foot.good')).toBeVisible();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('.results')).toBeVisible();
});

test('quitting a lesson keeps the app usable and asks first', async ({ page }) => {
  await open(page, seed());
  await page.locator('.upnext').click();
  await page.locator('#quit').click();
  await page.locator('[data-m=n]').click();
  await expect(page.locator('.lesson')).toBeVisible();
  await page.locator('#quit').click();
  await page.locator('[data-m=y]').click();
  await expect(page.locator('.greet')).toBeVisible();
  expect((await saved(page)).lessons).toBe(0);
});

test('fact warm-up completes its quest and offers Star Blaster', async ({ page }) => {
  await open(page, seed());
  await page.locator('.quest-go[data-act=warmup]').click();
  await expect(page.locator('.qtag')).toHaveText('Fact warm-up');
  await finishLesson(page);
  await expect(page.locator('#blast')).toBeVisible();
  await page.locator('#done').click();
  await expect(page.locator('.quest').first()).toHaveClass(/done/);
});

test('review lesson: built from learned skills, completes its quest, scores each skill', async ({ page }) => {
  const list = SKILLS.slice(0, 3);
  await open(page, seed({ skills: learned(list, 1, '2026-01-01') }));
  await page.locator('.quest-go[data-act=review]').click();
  await expect(page.locator('.lcount')).toHaveText('1 / 10');
  await finishLesson(page);
  await page.locator('#done').click();
  const p = await saved(page);
  expect(p.quests.list[2].done).toBe(true);
  for (const s of list) {
    expect(p.skills[s.id].level, 'reviews never add stars').toBe(1);
    expect(p.skills[s.id].due > today(), `${s.id} rescheduled`).toBe(true);
  }
});

test('"Finish 2 lessons" Go scrolls to the Up next skill', async ({ page }) => {
  await open(page, seed({ skills: learned(SKILLS.slice(0, 5), 3) }));
  await page.locator('.quest-go[data-act=lessons]').click();
  const next = page.locator('.node.next');
  await expect(next).toHaveClass(/spot/);
  await expect(next).toBeInViewport();
});

test('progress survives a reload', async ({ page }) => {
  await open(page, seed());
  await page.locator('.upnext').click();
  await finishLesson(page);
  await page.locator('#done').click();
  const before = await saved(page);
  await page.reload();
  await expect(page.locator('.greet h2')).toHaveText('Hi Ana!');
  expect(await saved(page)).toEqual(before);
  await expect(page.locator('.ring b')).toHaveText(String(before.days[today()].xp));
});
