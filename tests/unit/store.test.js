import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { store, fresh, at, KEY } from '../helpers/env.js';

beforeEach(() => fresh());

test('today() formats a local date as YYYY-MM-DD', () => {
  assert.equal(store.today(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(store.today(new Date(2026, 11, 31, 0, 0)), '2026-12-31');
});

test('create() starts a complete blank profile and saves it', () => {
  const p = store.get();
  assert.equal(p.name, 'Tester');
  assert.equal(p.version, 1);
  assert.equal(p.xp, 0);
  assert.equal(p.dailyGoal, 50);
  assert.deepEqual(p.equipped, { theme: 'teal', char: 'miku', song: 'hello' });
  assert.deepEqual(p.arcade, { best: 0, plays: 0 });
  assert.deepEqual(p.cruiser, { best: 0, plays: 0, day: null });
  assert.equal(p.lastBackup, null);
  assert.ok(localStorage.getItem(KEY), 'saved straight away');
});

test('save() and load() round-trip the profile', () => {
  store.get().xp = 123;
  store.get().skills.abc = { level: 2 };
  store.save();
  const back = store.load();
  assert.equal(back.xp, 123);
  assert.equal(back.skills.abc.level, 2);
  assert.deepEqual(back.skills.abc.recent, [], 'missing skill fields are filled in');
});

test('load() fills in fields an older profile is missing', () => {
  localStorage.setItem(KEY, JSON.stringify({ version: 1, name: 'Old', xp: 10, notes: 0 }));
  const p = store.load();
  assert.equal(p.name, 'Old');
  assert.deepEqual(p.cruiser, { best: 0, plays: 0, day: null });
  assert.deepEqual(p.snooze, {});
  assert.equal(p.lessons, 0);
});

test('load() returns null when nothing is saved or the data is unreadable', () => {
  localStorage.clear();
  assert.equal(store.load(), null);
  localStorage.setItem(KEY, '{not json');
  assert.equal(store.load(), null);
});

test('reset() removes the saved profile', () => {
  store.reset();
  assert.equal(store.get(), null);
  assert.equal(localStorage.getItem(KEY), null);
});

test('dayRecord() creates today on first use and reuses it', (t) => {
  at(t, '2026-12-12T09:00');
  const d = store.dayRecord();
  d.xp = 30;
  assert.equal(store.dayRecord().xp, 30);
  assert.ok(store.get().days['2026-12-12']);
});

test('daysSinceBackup() counts whole days and is null before the first backup', (t) => {
  const set = at(t, '2026-12-12T09:00');
  assert.equal(store.daysSinceBackup(), null);
  store.get().lastBackup = '2026-12-12';
  assert.equal(store.daysSinceBackup(), 0);
  set('2026-12-21T20:00');
  assert.equal(store.daysSinceBackup(), 9);
});

const file = (obj) => new File([typeof obj === 'string' ? obj : JSON.stringify(obj)], 'backup.json', { type: 'application/json' });

test('importBackup() restores a valid backup and fills in missing fields', async () => {
  const data = { ...store.get(), name: 'Restored', xp: 999 };
  delete data.cruiser;
  const p = await store.importBackup(file(data));
  assert.equal(p.name, 'Restored');
  assert.equal(p.xp, 999);
  assert.deepEqual(p.cruiser, { best: 0, plays: 0, day: null });
  assert.equal(JSON.parse(localStorage.getItem(KEY)).name, 'Restored');
});

test('importBackup() rejects files that are not MikuMath backups', async () => {
  await assert.rejects(store.importBackup(file('not json')));
  await assert.rejects(store.importBackup(file({ hello: 'world' })), /not a MikuMath backup/);
  await assert.rejects(store.importBackup(file({ version: 2, xp: 1 })), /not a MikuMath backup/);
  assert.equal(store.get().name, 'Tester', 'the current profile is untouched');
});

// ---------- Untrusted data (code review: backup files could inject HTML or brick the app) ----------
test('sanitise() strips HTML and wrong types from every field', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const p = store.sanitise({
    version: 1, name: `Ana${evil}`, xp: '5', notes: evil, dailyGoal: evil,
    streak: { count: evil, best: 4, freezes: 99, last: evil },
    equipped: { theme: evil, char: 'miku', song: null },
    quests: { date: '2026-12-12', v: 2, list: [{ kind: 'warmup', text: evil, target: 1, progress: evil, reward: evil }, { kind: evil }] },
    arcade: { best: evil }, cruiser: { best: 1e99, day: 'today' },
    collection: ['char:haru', evil, 'char:haru'],
    history: [{ at: evil, mode: evil, correct: 3, total: 8 }],
    snooze: { install: '2026-12-20', [evil]: '2026-12-20', backup: evil },
    parent: { pin: '12a4' },
  });
  const text = JSON.stringify(p);
  assert.ok(!/[<>]/.test(text), text.match(/.{20}[<>].{20}/)?.[0]);
  assert.equal(p.name, 'Anaimg src=x onerror=alert(1)'.slice(0, 24));
  assert.equal(p.xp, 0);
  assert.equal(p.notes, 0);
  assert.equal(p.dailyGoal, 50);
  assert.deepEqual(p.streak, { count: 0, last: null, best: 4, freezes: 3 });
  assert.equal(p.equipped.theme, 'teal');
  assert.equal(p.equipped.song, 'hello');
  assert.equal(p.quests.list.length, 1);
  assert.equal(p.cruiser.best, 1e9);
  assert.equal(p.cruiser.day, null);
  assert.deepEqual(p.collection, ['char:haru']);
  assert.deepEqual(p.snooze, { install: '2026-12-20' });
  assert.equal(p.parent.pin, null);
});

test('sanitise() survives nulls and wrong shapes everywhere', () => {
  for (const bad of [null, 5, 'x', [], { streak: null, skills: null, quests: null, days: [], facts: 'x', history: {} }]) {
    const p = store.sanitise(bad);
    assert.equal(typeof p.streak.count, 'number');
    assert.deepEqual(p.skills, {});
    assert.deepEqual(p.quests.list, []);
  }
});

test('sanitise() clamps star levels to 0–3', () => {
  const p = store.sanitise({ skills: { a: { level: 7 }, b: { level: -2 }, c: { level: 'x' } } });
  assert.deepEqual([p.skills.a.level, p.skills.b.level, p.skills.c.level], [3, 0, 0]);
});

test('sanitise() marks a day already over the goal as paid (no double reward after an update)', () => {
  const p = store.sanitise({ dailyGoal: 50, days: { '2026-12-12': { xp: 60 }, '2026-12-11': { xp: 10 } } });
  assert.equal(p.days['2026-12-12'].goalPaid, true);
  assert.equal(p.days['2026-12-11'].goalPaid, undefined);
});

test('a restore can be undone', async () => {
  store.get().xp = 77; store.save();
  assert.equal(store.canUndoRestore(), false);
  await store.importBackup(file({ ...store.get(), xp: 5 }));
  assert.equal(store.get().xp, 5);
  assert.equal(store.canUndoRestore(), true);
  assert.equal(store.undoRestore().xp, 77);
  assert.equal(store.canUndoRestore(), false);
});
