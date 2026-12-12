import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAnswer, near, fmt, simplify, fracStr, gcd, lcm, r, choices, ordinal, shuffle } from '../../js/util.js';

test('parseAnswer reads whole numbers, decimals and negatives', () => {
  assert.equal(parseAnswer('42'), 42);
  assert.equal(parseAnswer(' 3.5 '), 3.5);
  assert.equal(parseAnswer('-7'), -7);
  assert.equal(parseAnswer('−7'), -7, 'the keypad minus sign');
  assert.equal(parseAnswer('1,000,000'), 1000000, 'commas are ignored');
});

test('parseAnswer reads fractions, mixed numbers and percentages', () => {
  assert.equal(parseAnswer('3/4'), 0.75);
  assert.equal(parseAnswer('-1/2'), -0.5);
  assert.equal(parseAnswer('1 1/2'), 1.5);
  assert.equal(parseAnswer('−2 1/4'), -2.25);
  assert.equal(parseAnswer('50%'), 0.5);
});

test('parseAnswer gives NaN for nothing or nonsense', () => {
  assert.ok(Number.isNaN(parseAnswer('')));
  assert.ok(Number.isNaN(parseAnswer(null)));
  assert.ok(Number.isNaN(parseAnswer('abc')));
  assert.ok(Number.isNaN(parseAnswer('1/2/3')));
});

test('near compares within a tolerance', () => {
  assert.ok(near(0.1 + 0.2, 0.3));
  assert.ok(!near(1, 1.01));
  assert.ok(near(1, 1.01, 0.05));
});

test('fmt groups thousands from 5 digits and uses a proper minus', () => {
  assert.equal(fmt(1234), '1234');
  assert.equal(fmt(12345), '12 345');
  assert.equal(fmt(1234567.5), '1 234 567.5');
  assert.equal(fmt(-12), '−12');
  assert.equal(fmt(0.1 + 0.2), '0.3');
  assert.equal(fmt('text'), 'text');
});

test('fractions simplify and print', () => {
  assert.deepEqual(simplify(6, 8), [3, 4]);
  assert.deepEqual(simplify(3, -6), [-1, 2]);
  assert.equal(fracStr(10, 5), '2');
  assert.equal(fracStr(2, 6), '1/3');
  assert.equal(gcd(12, 18), 6);
  assert.equal(gcd(0, 0), 1);
  assert.equal(lcm(4, 6), 12);
  assert.equal(r(1 / 3, 2), 0.33);
});

test('choices keeps the right answer, drops duplicates and caps the count', () => {
  for (let i = 0; i < 50; i++) {
    const c = choices(5, [5, 6, 6, 7, 8, 9], 4);
    assert.equal(c.length, 4);
    assert.ok(c.includes('5'));
    assert.equal(new Set(c).size, 4);
  }
});

test('ordinal suffixes', () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '101st', '111th']);
});

test('shuffle returns a new array with the same items', () => {
  const a = [1, 2, 3, 4, 5];
  const s = shuffle(a);
  assert.notEqual(s, a);
  assert.deepEqual([...s].sort(), a);
});
