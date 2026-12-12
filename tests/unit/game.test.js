import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { store, fresh, at } from '../helpers/env.js';
const game = await import('../../js/game.js');
const { CHARACTERS } = await import('../../js/characters.js');
const { SONGS } = await import('../../js/songs.js');
const { SKILLS } = await import('../../js/skills.js');

beforeEach(() => fresh());

test('rankInfo() climbs ranks with a growing XP step', () => {
  assert.deepEqual(game.rankInfo(0), { rank: 1, into: 0, need: 100 });
  assert.deepEqual(game.rankInfo(99), { rank: 1, into: 99, need: 100 });
  assert.deepEqual(game.rankInfo(100), { rank: 2, into: 0, need: 140 });
  assert.deepEqual(game.rankInfo(240), { rank: 3, into: 0, need: 180 });
  assert.equal(game.RANK_XP(5), 260);
});

test('addXP() adds XP, flags a rank-up and the daily goal once', (t) => {
  at(t, '2026-12-12T10:00');
  const p = store.get();
  let r = game.addXP(40);
  assert.deepEqual(r, { rankUp: false, goalJustMet: false });
  r = game.addXP(70);
  assert.deepEqual(r, { rankUp: true, goalJustMet: true });
  assert.equal(p.xp, 110);
  assert.equal(p.notes, 20, '+20 notes for the daily goal');
  assert.equal(p.streak.count, 1);
  r = game.addXP(30);
  assert.equal(r.goalJustMet, false, 'only once a day');
  assert.equal(p.notes, 20);
});

test('the streak grows on consecutive days and restarts after a gap', (t) => {
  const set = at(t, '2026-12-10T10:00');
  const p = store.get();
  game.addXP(60);
  set('2026-12-11T10:00'); game.addXP(60);
  set('2026-12-12T10:00'); game.addXP(60);
  assert.equal(p.streak.count, 3);
  assert.equal(p.streak.best, 3);
  set('2026-12-16T10:00'); game.addXP(60);
  assert.equal(p.streak.count, 1);
  assert.equal(p.streak.best, 3);
});

test('a 7-day streak earns a freeze, capped at 3', (t) => {
  const set = at(t, '2026-12-01T10:00');
  const p = store.get();
  p.streak.freezes = 2;
  for (let d = 1; d <= 14; d++) { set(`2026-12-${String(d).padStart(2, '0')}T10:00`); game.addXP(60); }
  assert.equal(p.streak.count, 14);
  assert.equal(p.streak.freezes, 3);
});

test('checkStreak() uses a freeze for one missed day, and breaks the streak after more', (t) => {
  const set = at(t, '2026-12-12T08:00');
  const p = store.get();
  Object.assign(p.streak, { count: 5, last: '2026-12-10', freezes: 1 });
  game.checkStreak();
  assert.equal(p.streak.count, 5);
  assert.equal(p.streak.freezes, 0);
  assert.equal(p.streak.last, '2026-12-11');
  Object.assign(p.streak, { count: 5, last: '2026-12-09', freezes: 1 });
  set('2026-12-12T08:00');
  game.checkStreak();
  assert.equal(p.streak.count, 0);
});

test('daily quests are always warm-up, 2 lessons, review, in that order', (t) => {
  at(t, '2026-12-12T10:00');
  const q = game.quests();
  assert.deepEqual(q.list.map((x) => [x.kind, x.target]), [['warmup', 1], ['lessons', 2], ['review', 1]]);
  assert.ok(q.list.every((x) => x.progress === 0 && !x.done && x.reward === 15));
});

test('questEvent() completes a quest once and pays its reward once', (t) => {
  at(t, '2026-12-12T10:00');
  const p = store.get();
  assert.deepEqual(game.questEvent('lessons'), []);
  const done = game.questEvent('lessons');
  assert.equal(done.length, 1);
  assert.equal(p.notes, 15);
  assert.deepEqual(game.questEvent('lessons'), []);
  assert.equal(p.notes, 15);
});

test('quests reset the next day', (t) => {
  const set = at(t, '2026-12-12T10:00');
  game.questEvent('warmup');
  assert.ok(game.quests().list[0].done);
  set('2026-12-13T07:00');
  assert.ok(!game.quests().list[0].done);
});

test('an older random quest list is swapped for the fixed one, keeping today’s progress', (t) => {
  at(t, '2026-12-12T10:00');
  store.get().quests = { date: '2026-12-12', list: [
    { kind: 'lessons', text: 'Finish 3 lessons', target: 3, progress: 2, done: false, reward: 15 },
    { kind: 'warmup', text: 'Do a Fact Warm-up', target: 1, progress: 1, done: true, reward: 15 },
    { kind: 'xp', text: 'Earn 80 XP', target: 80, progress: 30, done: false, reward: 15 },
  ] };
  const list = game.quests().list;
  assert.deepEqual(list.map((x) => [x.kind, x.progress, x.done]), [['warmup', 1, true], ['lessons', 2, false], ['review', 0, false]]);
});

test('rollSticker() never repeats and returns null once she has them all', () => {
  const seen = new Set();
  for (let i = 0; i < game.STICKERS.length; i++) {
    const s = game.rollSticker();
    assert.ok(s && !seen.has(s.id));
    seen.add(s.id);
  }
  assert.equal(game.rollSticker(), null);
});

test('unlockState() describes each kind of unlock rule', () => {
  const p = store.get();
  p.notes = 50;
  assert.equal(game.unlockState({ unlock: { free: true } }).ok, true);
  const priced = game.unlockState({ unlock: { price: 100 } });
  assert.equal(priced.ok, false);
  assert.equal(priced.buy, 100);
  assert.equal(priced.progress, 0.5);
  const st = { stars: 10, streak: 2, rank: 3, lessons: 7, mastered: false };
  assert.equal(game.unlockState({ unlock: { lessons: 8 } }, st).ok, false);
  assert.equal(game.unlockState({ unlock: { lessons: 7 } }, st).ok, true);
  assert.equal(game.unlockState({ unlock: { rank: 3 } }, st).label, 'Reach rank 3');
  assert.equal(game.unlockState({ unlock: { mastered: true } }, st).ok, false);
  assert.equal(game.unlockState({ unlock: { mastered: true } }, { ...st, mastered: true }).ok, true);
});

test('stats().mastered needs ★★ on every skill of one level', () => {
  const p = store.get();
  const level0 = SKILLS.filter((s) => s.unit === 'y5');
  level0.slice(1).forEach((s) => { p.skills[s.id] = { level: 2 }; });
  assert.equal(game.stats().mastered, false);
  p.skills[level0[0].id] = { level: 3 };
  assert.equal(game.stats().mastered, true);
});

test('claimMilestones() grants each earned character once', () => {
  const p = store.get();
  p.lessons = 8;
  const fresh1 = game.claimMilestones([['char', CHARACTERS], ['song', SONGS]]);
  assert.deepEqual(fresh1.filter((f) => f.kind === 'char').map((f) => f.item.id), ['haru', 'yuki']);
  assert.deepEqual(game.claimMilestones([['char', CHARACTERS]]), []);
  assert.ok(game.owned('char', 'haru'));
});

// ---------- Code review fixes ----------
test('lowering the goal below today’s XP pays the reward and counts for the streak, once', (t) => {
  at(t, '2026-12-12T10:00');
  const p = store.get();
  game.addXP(40);
  assert.equal(game.setGoal(30), true);
  assert.equal(p.notes, 20);
  assert.equal(p.streak.last, '2026-12-12');
  assert.equal(game.setGoal(120), false);
  assert.equal(game.setGoal(30), false, 'raising then lowering again does not pay twice');
  game.addXP(200);
  assert.equal(p.notes, 20);
});

test('a freeze is used even when the app stayed open over the missed day', (t) => {
  const set = at(t, '2026-12-10T10:00');
  const p = store.get();
  game.addXP(60);
  assert.equal(p.streak.freezes, 1);
  set('2026-12-12T10:00'); // 11th missed, app never reloaded
  game.addXP(60);
  assert.equal(p.streak.count, 2);
  assert.equal(p.streak.freezes, 0);
});

test('the freeze lands on yesterday across a daylight-saving change', (t) => {
  // NZ clocks go forward at 2am on the last Sunday of September (2026-09-27).
  at(t, '2026-09-28T00:30');
  const p = store.get();
  Object.assign(p.streak, { count: 4, last: '2026-09-26', freezes: 1 });
  game.checkStreak();
  assert.equal(p.streak.last, '2026-09-27');
});
