import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { store, fresh, at } from '../helpers/env.js';
const learn = await import('../../js/learn.js');
const { SKILLS, UNITS } = await import('../../js/skills.js');

beforeEach(() => fresh());
const first = SKILLS[0].id;

test('record() tracks attempts and keeps the last 20 results', () => {
  for (let i = 0; i < 25; i++) learn.record(first, i % 2 === 0);
  const s = store.get().skills[first];
  assert.equal(s.attempts, 25);
  assert.equal(s.correct, 13);
  assert.equal(s.recent.length, 20);
});

test('accuracy() is null until answered; isWeak() needs 5 answers under 70%', () => {
  assert.equal(learn.accuracy(first), null);
  [1, 0, 0, 1].forEach((ok) => learn.record(first, !!ok));
  assert.equal(learn.isWeak(first), false, 'only 4 answers');
  learn.record(first, false);
  assert.equal(learn.accuracy(first), 0.4);
  assert.equal(learn.isWeak(first), true);
});

test('a lesson at 80%+ earns a star, up to 3, and schedules a review', (t) => {
  at(t, '2026-12-12T10:00');
  let r = learn.finishSkillLesson(first, 7, 8);
  assert.deepEqual([r.levelUp, r.newLevel], [true, 1]);
  assert.equal(store.get().skills[first].due, '2026-12-13');
  r = learn.finishSkillLesson(first, 6, 8);
  assert.deepEqual([r.levelUp, r.newLevel], [false, 1], '75% is not enough');
  learn.finishSkillLesson(first, 8, 8);
  learn.finishSkillLesson(first, 8, 8);
  r = learn.finishSkillLesson(first, 8, 8);
  assert.equal(r.newLevel, 3, 'capped at 3 stars');
});

test('reviews stretch the gap when passed and shrink it when failed', (t) => {
  at(t, '2026-12-12T10:00');
  store.get().skills[first] = { level: 1, attempts: 0, correct: 0, recent: [], last: null, due: null, reviews: 0 };
  learn.finishSkillLesson(first, 9, 10, { review: true });
  assert.equal(store.get().skills[first].due, '2026-12-15', '3 days');
  learn.finishSkillLesson(first, 9, 10, { review: true });
  assert.equal(store.get().skills[first].due, '2026-12-19', '7 days');
  learn.finishSkillLesson(first, 2, 10, { review: true });
  assert.equal(store.get().skills[first].due, '2026-12-15', 'back to 3 days');
  assert.equal(store.get().skills[first].level, 1, 'reviews never add stars');
});

test('isDue() is true from the due date for started skills only', (t) => {
  const set = at(t, '2026-12-12T10:00');
  learn.finishSkillLesson(first, 8, 8);
  assert.equal(learn.isDue(first), false);
  set('2026-12-13T06:00');
  assert.equal(learn.isDue(first), true);
  assert.equal(learn.isDue(SKILLS[1].id), false);
});

test('buildLesson() makes 8 questions, the first two one level easier', () => {
  store.get().skills[first] = { level: 2, attempts: 0, correct: 0, recent: [], last: null, due: null, reviews: 0 };
  const qs = learn.buildLesson(first);
  assert.equal(qs.length, 8);
  assert.deepEqual(qs.map((q) => q.diff), [2, 2, 3, 3, 3, 3, 3, 3]);
  assert.ok(qs.every((q) => q.skill === first));
});

test('buildReview() is null with nothing learned, then mixes learned skills', () => {
  assert.equal(learn.buildReview(), null);
  for (const s of SKILLS.slice(0, 4)) store.get().skills[s.id] = { level: 1, attempts: 0, correct: 0, recent: [], last: null, due: null, reviews: 0 };
  const qs = learn.buildReview();
  assert.equal(qs.length, 10);
  assert.ok(qs.every((q) => SKILLS.slice(0, 4).some((s) => s.id === q.skill)));
});

test('buildMixed() stays inside one level', () => {
  const qs = learn.buildMixed('y7');
  assert.equal(qs.length, 12);
  assert.ok(qs.every((q) => SKILLS.find((s) => s.id === q.skill).unit === 'y7'));
});

test('each level has 6 placement skills and a block of 6 questions', () => {
  for (const u of UNITS) assert.equal(learn.placementBlock(u.id).length, 6, u.id);
});

test('placement: pass Level 0, stop in Level 1', () => {
  const tested = (u) => SKILLS.filter((s) => s.unit === u && s.placement);
  const res = {};
  tested('y5').forEach((s, i) => { res[s.id] = i !== 0; });
  tested('y6').forEach((s, i) => { res[s.id] = i < 2; });
  assert.equal(learn.applyPlacement(res), 'y6');
  const lvl = (id) => store.get().skills[id]?.level || 0;
  assert.equal(lvl(tested('y5')[1].id), 2, 'right in a passed level: ★★');
  assert.equal(lvl(tested('y5')[0].id), 0, 'missed: stays 0');
  assert.equal(lvl(SKILLS.find((s) => s.unit === 'y5' && !s.placement).id), 1, 'untested in a passed level: ★');
  assert.equal(lvl(tested('y6')[0].id), 1, 'right in the stopping level: ★');
  assert.ok(!SKILLS.some((s) => s.unit === 'y7' && lvl(s.id) > 0), 'later levels untouched');
  assert.equal(store.get().placementDone, true);
});

test('placement: passing every level starts at High School Ready', () => {
  const res = {};
  for (const s of SKILLS.filter((x) => x.placement)) res[s.id] = true;
  assert.equal(learn.applyPlacement(res), 'y9');
});

test('nextSkill(): weak first, then the first unstarted skill', () => {
  assert.equal(learn.nextSkill(), first);
  store.get().skills[first] = { level: 1, attempts: 5, correct: 5, recent: [1, 1, 1, 1, 1], last: null, due: null, reviews: 0 };
  assert.equal(learn.nextSkill(), SKILLS[1].id);
  const weak = SKILLS[10].id;
  store.get().skills[weak] = { level: 1, attempts: 5, correct: 0, recent: [0, 0, 0, 0, 0], last: null, due: null, reviews: 0 };
  assert.equal(learn.nextSkill(), weak);
});

test('unitProgress() counts stars and started skills', () => {
  const y5 = SKILLS.filter((s) => s.unit === 'y5');
  store.get().skills[y5[0].id] = { level: 3 };
  store.get().skills[y5[1].id] = { level: 1 };
  assert.deepEqual(learn.unitProgress('y5'), { stars: 4, max: y5.length * 3, done: 2, total: y5.length });
});
