// Multiplication/division fact fluency: adaptive picking + strategy hints (no rote chanting).
import * as store from './store.js';
import { rand, pick } from './util.js';

const key = (a, b) => (a <= b ? `${a}x${b}` : `${b}x${a}`);

function weight(a, b) {
  const f = store.get().facts[key(a, b)];
  if (!f) return 3;                       // unseen: fairly likely
  const errRate = (f.wrong + 1) / (f.seen + 2);
  const slow = f.ms > 6000 ? 1.5 : f.ms > 3500 ? 1 : 0.3;
  return 0.3 + errRate * 6 + slow;
}

export function genFact() {
  // Weighted pick over 2..12 × 2..12, skipping the trivial ×1 and ×10-only facts most of the time.
  const items = [];
  let total = 0;
  for (let a = 2; a <= 12; a++) for (let b = a; b <= 12; b++) {
    const w = weight(a, b) * (a === 10 || b === 10 ? 0.4 : 1);
    items.push([a, b, w]);
    total += w;
  }
  let t = Math.random() * total;
  let [a, b] = items[0];
  for (const it of items) { t -= it[2]; if (t <= 0) { [a, b] = it; break; } }
  if (Math.random() < 0.5) [a, b] = [b, a];
  const divide = Math.random() < 0.3;
  if (divide) {
    return { type: 'num', fact: key(a, b), tag: 'Fact warm-up', prompt: 'Divide', big: `${a * b} ÷ ${a} =`, answer: b, hint: `Think: ${a} times what makes ${a * b}?`, explain: `${a} × ${b} = ${a * b}, so ${a * b} ÷ ${a} = ${b}.` };
  }
  return { type: 'num', fact: key(a, b), tag: 'Fact warm-up', prompt: 'Multiply', big: `${a} × ${b} =`, answer: a * b, hint: nudge(a, b), explain: `${strategy(a, b)}` };
}

// The same strategy as a nudge, without giving away the answer.
export function nudge(a, b) {
  const [x, y] = a <= b ? [a, b] : [b, a];
  const o = (n) => (x === n ? y : x);
  if (x === 10 || y === 10) return 'Times 10 shifts every digit one place left.';
  if (x === 2) return `Double ${y}.`;
  if (x === 4) return `Double ${y}, then double again.`;
  if (x === 8) return `Double ${y} three times.`;
  if (x === 5) return `Work out ${y} × 10, then halve it.`;
  if (x === 9 || y === 9) return `Work out ${o(9)} × 10, then take away one ${o(9)}.`;
  if (x === 11 || y === 11) return `Work out ${o(11)} × 10, then add one more ${o(11)}.`;
  if (x === 12 || y === 12) return `Work out ${o(12)} × 10, then add ${o(12)} × 2.`;
  if (x === 3) return `Double ${y}, then add one more ${y}.`;
  if (x === 6) return `Work out 5 × ${y}, then add one more ${y}.`;
  if (x === 7) return `Work out 5 × ${y} and 2 × ${y}, then add them.`;
  return 'Think of a fact you know nearby, then adjust.';
}

// A thinking strategy rather than "just remember it".
export function strategy(a, b) {
  const [x, y] = a <= b ? [a, b] : [b, a]; // x small
  const p = x * y;
  if (x === 10 || y === 10) return `Times 10 shifts every digit one place left: ${p}.`;
  if (x === 2) return `Double ${y}: ${y} + ${y} = ${p}.`;
  if (x === 4) return `Double, then double again: ${y} → ${2 * y} → ${p}.`;
  if (x === 8) return `Double three times: ${y} → ${2 * y} → ${4 * y} → ${p}.`;
  if (x === 5) return `Half of ${y} × 10: ${y} × 10 = ${y * 10}, half is ${p}.`;
  if (x === 9 || y === 9) { const o = x === 9 ? y : x; return `${o} × 10 = ${o * 10}, take away one ${o}: ${o * 10} − ${o} = ${p}.`; }
  if (y === 11 || x === 11) { const o = x === 11 ? y : x; return `${o} × 10 + ${o} = ${o * 10} + ${o} = ${p}.`; }
  if (y === 12 || x === 12) { const o = x === 12 ? y : x; return `${o} × 10 + ${o} × 2 = ${o * 10} + ${o * 2} = ${p}.`; }
  if (x === 3) return `Double ${y} then add one more ${y}: ${2 * y} + ${y} = ${p}.`;
  if (x === 6) return `5 × ${y} = ${5 * y}, add one more ${y}: ${p}.`;
  if (x === 7) return `5 × ${y} = ${5 * y}, plus 2 × ${y} = ${2 * y}, makes ${p}.`;
  if (x === y) return `${x} squared: ${x} × ${x} = ${p}.`;
  return `${x} × ${y} = ${p}.`;
}

export function recordFact(fk, ok, ms) {
  const p = store.get();
  const f = p.facts[fk] || (p.facts[fk] = { seen: 0, wrong: 0, ms: 0 });
  f.seen++;
  if (!ok) f.wrong++;
  f.ms = f.ms ? Math.round(f.ms * 0.6 + Math.min(ms, 15000) * 0.4) : Math.min(ms, 15000);
}

// For the parent heat-map: 0..1 mastery or null if unseen.
export function factScore(a, b) {
  const f = store.get().facts[key(a, b)];
  if (!f || f.seen === 0) return null;
  const acc = 1 - f.wrong / f.seen;
  const speed = f.ms < 3500 ? 1 : f.ms < 6000 ? 0.7 : 0.4;
  return acc * speed;
}

export { rand, pick };
