// Facts, songs, characters, stickers and themes: catalogue rules that are easy to break by accident.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { store, fresh } from '../helpers/env.js';
const facts = await import('../../js/facts.js');
const game = await import('../../js/game.js');
const { SONGS, parse, freq } = await import('../../js/songs.js');
const { CHARACTERS } = await import('../../js/characters.js');
const root = new URL('../../', import.meta.url);

beforeEach(() => fresh());

test('genFact() makes 2–12 times-table and division facts with correct answers', () => {
  for (let i = 0; i < 500; i++) {
    const q = facts.genFact();
    const m = q.big.match(/^(\d+) ([×÷]) (\d+) =$/);
    assert.ok(m, q.big);
    const [a, op, b] = [Number(m[1]), m[2], Number(m[3])];
    assert.equal(q.answer, op === '×' ? a * b : a / b);
    assert.ok(q.hint && q.explain);
    // The hint is a nudge: it must not contain the answer itself.
    const words = q.hint.match(/\d+/g)?.map(Number) || [];
    if (op === '÷' && b !== q.answer) assert.ok(!words.includes(q.answer), `division hint gives away ${q.answer}: ${q.hint}`);
    else assert.ok(!q.hint.includes(`= ${q.answer}`), `hint gives away ${q.answer}: ${q.hint}`);
  }
});

test('recordFact() and factScore() rate speed and accuracy', () => {
  assert.equal(facts.factScore(3, 4), null);
  facts.recordFact('3x4', true, 2000);
  assert.equal(facts.factScore(4, 3), 1, 'order does not matter; quick and right');
  facts.recordFact('3x4', false, 8000);
  assert.ok(facts.factScore(3, 4) < 0.6);
});

test('song notation parses notes, lengths and rests', () => {
  assert.deepEqual(parse('C5 E5/2 r r/3'), [{ note: 'C5', steps: 1 }, { note: 'E5', steps: 2 }, { note: null, steps: 1 }, { note: null, steps: 3 }]);
  assert.equal(Math.round(freq('A4')), 440);
  assert.equal(Math.round(freq('C5')), 523);
  assert.equal(freq('H2'), null);
});

test('every song note is a real pitch', () => {
  for (const s of SONGS) {
    for (const line of [s.lead, s.bass].filter(Boolean)) for (const e of parse(line)) if (e.note) assert.ok(freq(e.note), `${s.id}: ${e.note}`);
  }
});

test('catalogue ids are unique', () => {
  for (const [name, list] of [['songs', SONGS], ['stickers', game.STICKERS], ['themes', game.THEMES], ['characters', CHARACTERS]]) {
    assert.equal(new Set(list.map((x) => x.id)).size, list.length, name);
  }
});

test('characters: Miku first and free, then boy/girl alternating with rising lesson targets, art on disk', () => {
  const BOYS = new Set(['haru', 'kenji', 'ryo', 'jun', 'dex']);
  assert.equal(CHARACTERS.length, 10);
  assert.equal(CHARACTERS[0].id, 'miku');
  assert.ok(CHARACTERS[0].unlock.free);
  CHARACTERS.slice(1).forEach((c, i) => {
    assert.equal(BOYS.has(c.id), i % 2 === 0, `${c.id} order`);
    assert.ok(c.unlock.lessons > (CHARACTERS[i].unlock.lessons || 0), `${c.id} unlocks after ${CHARACTERS[i].id}`);
  });
  for (const c of CHARACTERS) for (const f of [c.face, c.art]) assert.ok(existsSync(new URL(f, root)), f);
});

test('the first song and the first theme are free and equipped on a new profile', () => {
  const p = store.get();
  assert.equal(SONGS.find((s) => s.id === p.equipped.song).unlock.free, true);
  assert.ok(game.THEMES.some((t) => t.id === p.equipped.theme && !t.price));
});

test('offline: the service worker caches every module and every character face', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  for (const f of readdirSync(new URL('js/', root))) if (f.endsWith('.js')) assert.ok(sw.includes(`'js/${f}'`), `js/${f}`);
  for (const f of readdirSync(new URL('js/gen/', root))) if (f.endsWith('.js')) assert.ok(sw.includes(`'js/gen/${f}'`), `js/gen/${f}`);
  for (const c of CHARACTERS) assert.ok(sw.includes(`'${c.face}'`), c.face);
});
